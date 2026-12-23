import { spawn } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

// 30-min stability session. Usage: pnpm build && node bench/stability.mjs
process.env.NEXT_TELEMETRY_DISABLED = "1";
const WARMUP_MS = 5 * 60_000;
const OBSERVE_MS = 25 * 60_000;
const SAMPLE_MS = 30_000;
const PORT = 31731;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const output = resolve(`bench/stability-${stamp}.jsonl`);
function save(row) {
  appendFileSync(output, `${JSON.stringify(row)}\n`, { flush: true });
}
const server = spawn(
  process.execPath,
  [
    resolve("node_modules/next/dist/bin/next"),
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(PORT),
  ],
  { stdio: "inherit" },
);
let browser;
const guard = setTimeout(
  () => {
    server.kill();
    browser?.close();
    process.exitCode = 1;
  },
  WARMUP_MS + OBSERVE_MS + 120_000,
);

async function collectSample(page, client, forced) {
  if (forced) await client.send("HeapProfiler.collectGarbage");
  const { usedSize } = await client.send("Runtime.getHeapUsage");
  const dom = await client.send("Memory.getDOMCounters");
  const app = await page.evaluate(() => ({
    at: performance.now(),
    hidden: document.hidden,
    url: location.pathname,
    accepted: Number(
      [...document.querySelectorAll("p")]
        .find((p) => p.textContent?.startsWith("Accepted items:"))
        ?.textContent.match(/Accepted items: ([\d,]+)/)?.[1]
        .replaceAll(",", "") ?? "0",
    ),
    articles: document.querySelectorAll("article").length,
    figures: document.querySelectorAll("figure").length,
    rows: document.querySelectorAll("table tbody tr").length,
  }));
  return { ...app, usedSize, ...dom, forced };
}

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

async function scenario(page, label) {
  const b = (n) => page.getByRole("button", { name: n, exact: true });
  if (label === "burst") {
    await b("Burst").click();
    await page.getByText(/300 pairs/).waitFor({ timeout: 8000 });
  } else if (label === "calm") {
    await b("Calm").click();
    await page.getByText(/30 pairs/).waitFor({ timeout: 8000 });
  } else if (label === "detail") {
    await page.getByRole("link", { name: /Details DEMO14/ }).click();
    await page.waitForURL("**/coin/DEMO14USDT");
    await page
      .getByText(/candles/)
      .first()
      .waitFor({ timeout: 8000 });
  } else if (label === "home") {
    await page.getByRole("link", { name: "Pulse" }).click();
    await page.waitForURL("/");
    await page.getByRole("article").first().waitFor({ timeout: 8000 });
  } else if (label === "disconnect") {
    await b("Disconnect").click();
    await delay(2000);
    await b("Reconnect").click();
    await page.getByText("Fresh").first().waitFor({ timeout: 10000 });
  } else if (label === "hide") {
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    });
    await delay(3000);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: false,
      });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    });
    await delay(2000);
  }
}

const schedule = [
  "burst",
  "detail",
  "home",
  "calm",
  "detail",
  "hide",
  "home",
  "burst",
  "disconnect",
  "detail",
  "calm",
  "home",
  "detail",
  "burst",
  "home",
  "hide",
  "calm",
  "disconnect",
  "detail",
  "home",
  "burst",
  "detail",
  "calm",
  "home",
];

try {
  await delay(2000);
  if (server.exitCode !== null) throw Error("Server failed to start");
  browser = await chromium.launch({ headless: false });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(10000);
  const client = await page.context().newCDPSession(page);
  save({
    type: "header",
    browser: browser.version(),
    node: process.version,
    build: readFileSync(resolve(".next/BUILD_ID"), "utf8").trim(),
    warmupMs: WARMUP_MS,
    observeMs: OBSERVE_MS,
    sampleMs: SAMPLE_MS,
    schedule,
  });
  await page.goto(ORIGIN);
  await page.getByText("Fresh").first().waitFor({ timeout: 15000 });
  process.stdout.write(`Output: ${output}\nWarmup: ${WARMUP_MS / 60000} min\n`);
  const warmupStart = performance.now();
  while (performance.now() - warmupStart < WARMUP_MS) {
    await delay(SAMPLE_MS);
    const s = await collectSample(page, client, false);
    process.stdout.write(
      `warmup: heap=${s.usedSize} nodes=${s.nodes} accepted=${s.accepted}\n`,
    );
  }
  const startCensus = await census(client);
  save({ type: "census", phase: "start", data: startCensus });
  const observeStart = performance.now();
  let si = 0;
  let sci = 0;
  while (performance.now() - observeStart < OBSERVE_MS) {
    const action = schedule[sci++ % schedule.length];
    try {
      await scenario(page, action);
      process.stdout.write(`action: ${action} ok\n`);
    } catch (err) {
      process.stdout.write(`action: ${action} failed: ${err.message}\n`);
      save({
        type: "error",
        action,
        message: err.message,
        elapsed: performance.now() - observeStart,
      });
    }
    await delay(SAMPLE_MS);
    const forced = si % 2 === 0;
    const s = await collectSample(page, client, forced);
    const elapsed = Math.round((performance.now() - observeStart) / 1000);
    save({ type: "sample", index: si, elapsed, ...s });
    process.stdout.write(
      `${elapsed}s: heap=${s.usedSize} nodes=${s.nodes} listeners=${s.jsEventListeners} accepted=${s.accepted} ${forced ? "(gc)" : "(natural)"}\n`,
    );
    si++;
  }
  const endCensus = await census(client);
  save({ type: "census", phase: "end", data: endCensus });
  process.stdout.write(`Done. ${si} samples in ${output}\n`);
  await page.close();
} finally {
  clearTimeout(guard);
  server.kill();
  await browser?.close();
}
