import { execFileSync, spawn } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

process.env.NEXT_TELEMETRY_DISABLED = "1";
mkdirSync(resolve(".next"), { recursive: true });
const cwd = mkdtempSync(resolve(".next/e4-"));
const output = join(cwd, "runs.jsonl");
const cli = resolve("node_modules/next/dist/bin/next");
const port = 31729;
for (const file of [
  "src",
  "package.json",
  "next.config.ts",
  "tsconfig.json",
  "postcss.config.mjs",
])
  cpSync(resolve(file), join(cwd, file), {
    recursive: true,
    filter: (p) => !p.endsWith(".test.ts") && !p.endsWith(".stories.tsx"),
  });
// Both variants load the same asynchronous chunk. Only the request time differs.
const file = join(cwd, "src/features/coin/detail.tsx");
const source = readFileSync(file, "utf8");
const marker = "const loadPlot =";
// Reproduce the historical click-to-open experiment only in the disposable copy.
const auto = 'useState<Chart>("loading")';
if (source.split(auto).length !== 2) throw Error("Review chart initial state");
if (source.split(marker).length !== 2) throw Error("Review chart import");
writeFileSync(
  file,
  source
    .replace(auto, "useState<Chart>(null)")
    .replace(
      marker,
      `if(typeof window!=='undefined'&&new URLSearchParams(location.search).has('immediate'))void import('./plot');\n${marker}`,
    ),
);
execFileSync(process.execPath, [cli, "build", "--webpack"], {
  cwd,
  timeout: 120000,
  stdio: "inherit",
});
const server = spawn(
  process.execPath,
  [cli, "start", "-H", "127.0.0.1", "-p", String(port)],
  { cwd, stdio: "inherit" },
);
let browser;
const timeout = setTimeout(() => {
  server.kill();
  browser?.close();
  process.exitCode = 1;
}, 360000);
function record(value) {
  appendFileSync(output, `${JSON.stringify(value)}\n`, { flush: true });
}
async function trial(round, profile, immediate) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const client = await page.context().newCDPSession(page);
  async function heap() {
    await client.send("HeapProfiler.collectGarbage");
    return (await client.send("Runtime.getHeapUsage")).usedSize;
  }
  await page.goto(
    `http://127.0.0.1:${port}/coin/DEMO14USDT${immediate ? "?immediate=1" : ""}`,
  );
  await page.getByText(/^120 candles/).waitFor();
  const ready = await page.evaluate(() => performance.now());
  if (profile === "burst") {
    await page.getByRole("button", { name: "Burst", exact: true }).click();
    await page.getByText(/300 pairs/).waitFor();
    await page.getByText(/^120 candles/).waitFor();
  }
  const button = page.getByRole("button", { name: "Show chart" });
  await button.scrollIntoViewIfNeeded();
  await delay(500);
  const sizes = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => new URL(r.name).pathname.endsWith(".js"))
        .reduce((total, r) => total + r.decodedBodySize, 0),
    );
  const initial = await sizes();
  const open = await button.evaluate(async (el) => {
    const start = performance.now();
    el.click();
    while (!document.querySelector("figure path.recharts-line-curve")) {
      if (performance.now() - start > 5000) throw Error("Chart unavailable");
      await new Promise(requestAnimationFrame);
    }
    return performance.now() - start;
  });
  const total = await sizes();
  if (!initial || (!immediate && total === initial))
    throw Error("Invalid chunk accounting");
  await delay(2200);
  const before = await heap();
  const metrics = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const count = () =>
      Number(
        [...document.querySelectorAll("p")]
          .find((p) => p.textContent.startsWith("Accepted items:"))
          .textContent.match(/Accepted items: ([\d,]+)/)[1]
          .replaceAll(",", ""),
      );
    const startCount = count();
    const windows = ["24", "120"].map((size) =>
      [
        ...document.querySelectorAll('[aria-label="Candle history"] button'),
      ].find((b) => b.textContent.trim() === size),
    );
    const summary = document.querySelector("[data-testid=summary]");
    const times = [],
      intervals = [];
    let running = true,
      hidden = document.hidden;
    await frame();
    const start = performance.now();
    let last = start;
    function tick() {
      const now = performance.now();
      hidden ||= document.hidden;
      intervals.push(now - last);
      last = now;
      if (running) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    for (let i = 0; i < 12; i++) {
      while (performance.now() - start < i * 500) await frame();
      const t = performance.now();
      const line = document.querySelector("figure path.recharts-line-curve");
      const old = line.getAttribute("d");
      windows[i % 2].click();
      do {
        await frame();
        if (performance.now() - t > 1500) throw Error("Zoom timeout");
      } while (
        !summary.textContent.startsWith(i % 2 ? "120 candles" : "24 candles") ||
        document
          .querySelector("figure path.recharts-line-curve")
          ?.getAttribute("d") === old
      );
      times.push(performance.now() - t);
    }
    while (performance.now() - start < 6000) await frame();
    running = false;
    const p95 = (values) =>
      [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];
    return {
      elapsed: performance.now() - start,
      accepted: count() - startCount,
      hidden,
      frames: intervals.length,
      frame95: p95(intervals),
      interaction95: p95(times),
      times,
    };
  });
  const after = await heap();
  if (metrics.hidden || !metrics.accepted || errors.length)
    throw Error(`Invalid trial ${errors}`);
  record({
    round,
    profile,
    immediate,
    initial,
    total,
    ready,
    open,
    before,
    after,
    ...metrics,
  });
  await page.close();
  process.stdout.write(
    `${round} ${profile} ${immediate} ${initial}/${total}\n`,
  );
}
try {
  await delay(1800);
  if (server.exitCode !== null) throw Error("Server failed");
  browser = await chromium.launch({ headless: false });
  process.stdout.write(`${output}\n`);
  record({
    browser: browser.version(),
    build: readFileSync(join(cwd, ".next/BUILD_ID"), "utf8"),
    node: process.version,
  });
  for (let round = 1; round <= 5; round++)
    for (const profile of ["calm", "burst"])
      for (const immediate of round % 2 ? [true, false] : [false, true])
        await trial(round, profile, immediate);
} finally {
  clearTimeout(timeout);
  server.kill();
  await browser?.close();
}
