import { spawn } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

process.env.NEXT_TELEMETRY_DISABLED = "1";
const memory = process.argv.includes("--memory");
const quick = process.argv.includes("--quick");
const output = join(mkdtempSync(resolve(".next/probe-")), "runs.jsonl");
const server = spawn(
  process.execPath,
  [
    resolve("node_modules/next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "31731",
  ],
  { stdio: "inherit" },
);
let browser;
const timeout = setTimeout(
  () => {
    server.kill();
    browser?.close();
    process.exitCode = 1;
  },
  memory ? 1560000 : 120000,
);
function save(row) {
  appendFileSync(output, `${JSON.stringify(row)}\n`, { flush: true });
}
async function open(page) {
  return page
    .getByRole("button", { name: "Show chart" })
    .evaluate(async (button) => {
      const t = performance.now();
      let figure = null,
        curve = null;
      const watch = new MutationObserver(() => {
        if (figure === null && document.querySelector("figure"))
          figure = performance.now() - t;
        if (
          curve === null &&
          document
            .querySelector("figure path.recharts-line-curve")
            ?.getAttribute("d")
        )
          curve = performance.now() - t;
      });
      watch.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["d"],
      });
      button.click();
      try {
        while (curve === null) {
          await new Promise(requestAnimationFrame);
          if (performance.now() - t > 3000) throw Error("Missing curve");
        }
      } finally {
        watch.disconnect();
      }
      const frame = performance.now() - t;
      const js = performance
        .getEntriesByType("resource")
        .filter(
          (r) => new URL(r.name).pathname.endsWith(".js") && r.startTime >= t,
        );
      if (figure === null || document.hidden)
        throw Error("Invalid chart sample");
      return {
        jsEnd: Math.max(0, ...js.map((r) => r.responseEnd - t)),
        bytes: js.reduce((n, r) => n + r.decodedBodySize, 0),
        figure,
        curve,
        frame,
      };
    });
}

// Count reachable objects after GC. Keep only aggregate counts and shallow bytes.
async function census(client) {
  const chunks = [];
  const onChunk = ({ chunk }) => chunks.push(chunk);
  client.on("HeapProfiler.addHeapSnapshotChunk", onChunk);
  try {
    await client.send("HeapProfiler.takeHeapSnapshot", {
      reportProgress: false,
    });
  } finally {
    client.off("HeapProfiler.addHeapSnapshotChunk", onChunk);
  }
  const {
    snapshot: { meta },
    nodes,
    strings,
  } = JSON.parse(chunks.join(""));
  const fields = meta.node_fields;
  const groups = new Map();
  for (let i = 0; i < nodes.length; i += fields.length) {
    const type = meta.node_types[0][nodes[i + fields.indexOf("type")]];
    const name = strings[nodes[i + fields.indexOf("name")]];
    const key =
      type === "object" && /^[\w.$]+$/.test(name) ? `${type}:${name}` : type;
    const row = groups.get(key) ?? [0, 0];
    row[0]++;
    row[1] += nodes[i + fields.indexOf("self_size")];
    groups.set(key, row);
  }
  return Object.fromEntries(
    [...groups].filter(([, v]) => v[0] >= 30 || v[1] >= 8192),
  );
}
async function sample(page, client) {
  await client.send("HeapProfiler.collectGarbage");
  const { usedSize } = await client.send("Runtime.getHeapUsage");
  const dom = await client.send("Memory.getDOMCounters");
  const state = await page.evaluate(() => ({
    at: performance.now(),
    hidden: document.hidden,
    accepted: Number(
      [...document.querySelectorAll("p")]
        .find((p) => p.textContent.startsWith("Accepted items:"))
        .textContent.match(/Accepted items: ([\d,]+)/)[1]
        .replaceAll(",", ""),
    ),
    bars: parseInt(
      document.querySelector("[data-testid=summary]").textContent,
      10,
    ),
    charts: document.querySelectorAll('[aria-label="Candle history"] figure')
      .length,
    curves: document.querySelectorAll(
      '[aria-label="Candle history"] figure path.recharts-line-curve[d]',
    ).length,
    pressed: document
      .querySelector('[aria-label="Candle history"] button')
      ?.getAttribute("aria-pressed"),
  }));
  if (state.hidden || state.bars !== 120) throw Error("Invalid memory sample");
  return { ...state, ...dom, usedSize };
}
// No locator handles during cycling. Weak references do not keep removed plots alive.
async function quickCheck(page, client, round) {
  const samples = [];
  for (let block = 0; block <= 4; block++) {
    await page.evaluate(
      async (count) => {
        const button = document.querySelector(
          '[aria-label="Candle history"] button',
        );
        window.plotRefs ??= [];
        const refs = window.plotRefs;
        async function until(test) {
          const start = performance.now();
          while (!test()) {
            if (performance.now() - start > 2500)
              throw Error("Chart transition timeout");
            await new Promise(requestAnimationFrame);
          }
        }
        for (let i = 0; i < count; i++) {
          button.click();
          await until(() =>
            document.querySelector("figure path.recharts-line-curve[d]"),
          );
          refs.push(new WeakRef(document.querySelector("figure")));
          button.click();
          await until(() => !document.querySelector("figure"));
        }
      },
      block === 0 ? 10 : 25,
    );
    await delay(500);
    const state = await sample(page, client);
    const retained = await page.evaluate(
      () => window.plotRefs.filter((ref) => ref.deref()).length,
    );
    if (state.charts || state.curves || state.pressed !== "false")
      throw Error("Chart still mounted");
    const lastAlive = await page.evaluate(() =>
      Boolean(window.plotRefs.at(-1)?.deref()),
    );
    samples.push({ ...state, retained, lastAlive });
  }
  await page.evaluate(() => document.querySelector("header a").click());
  await page.waitForSelector("table a");
  await delay(800);
  await client.send("HeapProfiler.collectGarbage");
  const afterExit = await page.evaluate(
    () => window.plotRefs.filter((ref) => ref.deref()).length,
  );
  save({ round, profile: "burst", mode: "quick", samples, afterExit });
  process.stdout.write(
    `${round}: ${JSON.stringify(samples.map((s) => [s.usedSize, s.nodes, s.jsEventListeners, s.retained, s.accepted]))}\n`,
  );
}
async function trial(round, profile, mode) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(8000);
  try {
    const client = await page.context().newCDPSession(page);
    await page.goto("http://127.0.0.1:31731/coin/DEMO14USDT");
    await page.getByText(/^120 candles/).waitFor();
    if (profile === "burst") {
      await page.getByRole("button", { name: "Burst", exact: true }).click();
      await page.getByText(/300 pairs/).waitFor();
      await page.getByText(/^120 candles/).waitFor();
    }
    // The detail route now opens the chart automatically. Start cycles hidden.
    const hide = () => page.getByRole("button", { name: "Hide chart" }).click();
    await page.waitForSelector("figure path.recharts-line-curve[d]");
    await hide();
    await delay(500);
    if (quick) {
      await quickCheck(page, client, round);
      return;
    }
    const reopen = mode === "closed" ? null : await open(page);
    if (!memory) {
      await hide();
      await delay(500);
      const warm = await open(page);
      save({ round, profile, reopen, warm });
      process.stdout.write(
        `${profile}: ${JSON.stringify(reopen)} warm ${warm.frame}\n`,
      );
      return;
    }
    if (mode === "cycle") await hide();
    await delay(20000);
    const start = round === 1 ? await census(client) : null;
    const samples = [await sample(page, client)];
    for (let i = 0; i < 6; i++) {
      const until = performance.now() + 10000;
      if (mode === "cycle")
        for (let j = 0; j < 5; j++) {
          await open(page);
          await delay(250);
          await hide();
        }
      await delay(Math.max(0, until - performance.now()));
      samples.push(await sample(page, client));
    }
    const end = round === 1 ? await census(client) : null;
    for (const s of samples) {
      const mounted = mode === "open";
      if (
        s.charts !== Number(mounted) ||
        s.curves !== Number(mounted) ||
        s.pressed !== String(mounted)
      )
        throw Error(`Unexpected mount state: ${mode} ${JSON.stringify(s)}`);
    }
    save({ round, profile, mode, samples, start, end });
    process.stdout.write(
      `${round} ${mode}: ${samples.map((s) => s.usedSize)}\n`,
    );
  } finally {
    await page.close();
  }
}
try {
  await delay(1600);
  if (server.exitCode !== null) throw Error("Server failed");
  browser = await chromium.launch({ headless: false });
  process.stdout.write(`${output}\n`);
  save({
    browser: browser.version(),
    node: process.version,
    build: readFileSync(resolve(".next/BUILD_ID"), "utf8"),
  });
  for (let round = 1; round <= 5; round++) {
    if (quick) await trial(round, "burst", "quick");
    else if (memory) {
      const modes = ["closed", "open", "cycle"];
      for (let i = 0; i < 3; i++)
        await trial(round, "burst", modes[(i + round - 1) % 3]);
    } else
      for (const profile of round % 2 ? ["calm", "burst"] : ["burst", "calm"])
        await trial(round, profile, "open");
  }
} finally {
  clearTimeout(timeout);
  server.kill();
  await browser?.close();
}
