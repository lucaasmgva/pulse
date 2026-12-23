import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { cpus, release, tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { nativeTabs } from "./native-tabs.mjs";

// 30-min stability session. Usage: pnpm build && node bench/stability.mjs
process.env.NEXT_TELEMETRY_DISABLED = "1";
process.env.PULSE_MODE = "demo";
const smoke = process.argv.includes("--smoke");
const WARMUP_MS = smoke ? 3000 : 5 * 60_000;
const OBSERVE_MS = smoke ? 24000 : 25 * 60_000;
const schedule = [
  "burst",
  "detail",
  "detail-hold",
  "home",
  "disconnect",
  "calm",
  "detail",
  "home",
];
const count = schedule.length * (smoke ? 1 : 6);
const SAMPLE_MS = OBSERVE_MS / count;
const PORT = 31731;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const output = resolve(smoke ? tmpdir() : "bench", `stability-${stamp}.jsonl`);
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
    void browser?.close();
    process.exitCode = 1;
  },
  WARMUP_MS + OBSERVE_MS + 120_000,
);

async function collectSample(page, client, forced) {
  if (forced) await client.send("HeapProfiler.collectGarbage");
  const { usedSize } = await client.send("Runtime.getHeapUsage");
  const dom = await client.send("Memory.getDOMCounters");
  const { metrics } = await client.send("Performance.getMetrics");
  const app = await page.evaluate(() => ({
    profile:
      document.querySelector("button[aria-pressed=true]") &&
      [...document.querySelectorAll("button[aria-pressed=true]")]
        .map((b) => b.textContent)
        .join(" ")
        .match(/Burst|Calm/)?.[0],
    ...window.probe(),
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
  assert.ok(app.profile && !app.hidden && app.accepted > 0);
  assert.equal(app.sockets, 0);
  assert.equal(app.errors, 0);
  return {
    ...app,
    usedSize,
    ...dom,
    forced,
    taskSeconds: metrics.find((m) => m.name === "TaskDuration").value,
  };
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
  return Object.fromEntries(groups);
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
    await page.waitForURL(`${ORIGIN}/`);
    await page.getByRole("article").first().waitFor({ timeout: 8000 });
  } else if (label === "disconnect") {
    await b("Disconnect").click();
    await page.getByText("Disconnected", { exact: true }).first().waitFor();
    await delay(1000);
    await b("Reconnect").click();
    await page.getByText("Fresh").first().waitFor({ timeout: 10000 });
  }
}

function instrument() {
  const timers = new Set();
  let errors = 0,
    sockets = 0;
  for (const name of ["error", "unhandledrejection"])
    window.addEventListener(name, () => errors++);
  const start = window.setInterval,
    stop = window.clearInterval;
  window.setInterval = (...args) => {
    const id = start(...args);
    timers.add(id);
    return id;
  };
  window.clearInterval = (id) => {
    timers.delete(id);
    stop(id);
  };
  window.WebSocket = new Proxy(window.WebSocket, {
    construct(target, args) {
      sockets++;
      return Reflect.construct(target, args);
    },
  });
  performance.setResourceTimingBufferSize(5000);
  window.probe = () => {
    const resources = performance.getEntriesByType("resource");
    return {
      errors,
      sockets,
      intervals: timers.size,
      requests: resources.length,
      cacheCandidates: resources.filter(
        (r) => r.transferSize === 0 && r.decodedBodySize > 0,
      ).length,
      origin: performance.timeOrigin,
      width: innerWidth,
      height: innerHeight,
    };
  };
}
async function attach(page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  const client = await page.context().newCDPSession(page);
  await client.send("Performance.enable");
  return client;
}

try {
  await delay(2000);
  if (server.exitCode !== null) throw Error("Server failed to start");
  browser = nativeTabs();
  const context = await browser.connect();
  const page = context.pages()[0];
  await page.bringToFront();
  const client = await attach(page);
  await page.addInitScript(instrument);
  save({
    type: "header",
    browser: context.browser().version(),
    smoke,
    stamp,
    seed: 42,
    cpu: cpus()[0].model,
    os: release(),
    base: execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim(),
    runnerSha256: createHash("sha256")
      .update(readFileSync(import.meta.filename))
      .update(readFileSync(new URL("./native-tabs.mjs", import.meta.url)))
      .digest("hex"),
    node: process.version,
    build: readFileSync(resolve(".next/BUILD_ID"), "utf8").trim(),
    warmupMs: WARMUP_MS,
    observeMs: OBSERVE_MS,
    sampleMs: SAMPLE_MS,
    schedule,
    lifecyclePhase: "after-end-census",
  });
  await page.goto(ORIGIN);
  await page.getByText("Fresh").first().waitFor({ timeout: 15000 });
  process.stdout.write(`Output: ${output}\nWarmup: ${WARMUP_MS / 60000} min\n`);
  await page.getByText("Seed 42", { exact: true }).waitFor();
  const origin = await page.evaluate(() => performance.timeOrigin);
  const warmupStart = performance.now();
  // Load the chart and both profiles before comparing Calm home censuses.
  for (const action of ["burst", "detail", "home", "calm"]) {
    await scenario(page, action);
  }
  await page.getByText("Fresh").first().waitFor();
  while (performance.now() - warmupStart < WARMUP_MS) {
    await delay(
      Math.min(SAMPLE_MS, WARMUP_MS - (performance.now() - warmupStart)),
    );
    const s = await collectSample(page, client, false);
    save({ type: "warmup", ...s });
    process.stdout.write(
      `warmup: heap=${s.usedSize} nodes=${s.nodes} accepted=${s.accepted}\n`,
    );
  }
  const startCensus = await census(client);
  save({
    type: "census",
    phase: "start",
    data: startCensus,
    elapsedMs: performance.now() - warmupStart,
  });
  const observeStart = performance.now();
  let si = 0;
  while (si < count) {
    const slot = si % schedule.length,
      action = schedule[slot];
    try {
      if (action !== "detail-hold") await scenario(page, action);
      process.stdout.write(`action: ${action} ok\n`);
    } catch (err) {
      process.stdout.write(`action: ${action} failed: ${err.message}\n`);
      save({
        type: "error",
        action,
        message: err.message,
        elapsed: performance.now() - observeStart,
      });
      throw err;
    }
    await delay(
      Math.max(1000, observeStart + (si + 1) * SAMPLE_MS - performance.now()),
    );
    const forced = Math.floor(si / schedule.length) % 2 === 0;
    const s = await collectSample(page, client, forced);
    const elapsed = Math.round((performance.now() - observeStart) / 1000);
    save({ type: "sample", index: si, elapsed, action, slot, ...s });
    assert.equal(s.origin, origin);
    assert.equal(s.profile, slot < 5 ? "Burst" : "Calm");
    assert.equal(s.url, [1, 2, 6].includes(slot) ? "/coin/DEMO14USDT" : "/");
    process.stdout.write(
      `${elapsed}s: heap=${s.usedSize} nodes=${s.nodes} listeners=${s.jsEventListeners} accepted=${s.accepted} ${forced ? "(gc)" : "(natural)"}\n`,
    );
    si++;
  }
  const endCensus = await census(client);
  save({
    type: "census",
    phase: "end",
    data: endCensus,
    elapsedMs: performance.now() - warmupStart,
    observedMs: performance.now() - observeStart,
  });
  // Driver reconnects add heap and listeners even on a static page.
  await client.detach();
  await scenario(page, "burst");
  await scenario(page, "detail");
  const result = await browser.suspend(page, await context.newPage());
  await result.page.getByText("Fresh").first().waitFor();
  assert.equal(
    await result.page.evaluate(() => performance.timeOrigin),
    origin,
  );
  save({
    type: "lifecycle",
    phase: "after-end-census",
    events: result.events,
    hidden: result.hidden,
  });
  process.stdout.write(`Done. ${si} samples in ${output}\n`);
} finally {
  clearTimeout(guard);
  server.kill();
  await browser?.close();
}
