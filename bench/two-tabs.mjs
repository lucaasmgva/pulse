import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

// Two-tab isolation test. Usage: pnpm build && node bench/two-tabs.mjs
process.env.NEXT_TELEMETRY_DISABLED = "1";
const PORT = 31731;
const ORIGIN = `http://127.0.0.1:${PORT}`;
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
const guard = setTimeout(() => {
  server.kill();
  browser?.close();
  process.exitCode = 1;
}, 120_000);
function ls(page, key) {
  return page.evaluate((k) => localStorage.getItem(k), key);
}

try {
  await delay(2000);
  if (server.exitCode !== null) throw Error("Server failed");
  browser = await chromium.launch({ headless: false });
  const results = [];

  // Test 1: Watchlist across tabs.
  const ctx1 = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const t1a = await ctx1.newPage();
  t1a.setDefaultTimeout(8000);
  const t1b = await ctx1.newPage();
  t1b.setDefaultTimeout(8000);
  await t1a.goto(ORIGIN);
  await t1a.getByText("Fresh").first().waitFor({ timeout: 15000 });
  await t1a.getByRole("button", { name: "Watchlist DEMO14 / USDT" }).click();
  await t1a.waitForFunction(() => {
    try {
      return localStorage.getItem("pulse:demo:watchlist")?.includes("DEMO14");
    } catch {
      return false;
    }
  });
  const stA = await ls(t1a, "pulse:demo:watchlist");
  await t1b.goto(ORIGIN);
  await t1b.getByText("Fresh").first().waitFor({ timeout: 15000 });
  const stB = await ls(t1b, "pulse:demo:watchlist");
  const pB = await t1b
    .getByRole("button", { name: "Watchlist DEMO14 / USDT" })
    .getAttribute("aria-pressed");
  await t1b.reload();
  await t1b.getByText("Fresh").first().waitFor({ timeout: 15000 });
  const pBr = await t1b
    .getByRole("button", { name: "Watchlist DEMO14 / USDT" })
    .getAttribute("aria-pressed");
  results.push({
    test: "watchlist-cross-tab",
    storageShared: stA === stB,
    tabBBeforeReload: pB,
    tabBAfterReload: pBr,
    note: "localStorage shared; Zustand hydrates on mount only.",
  });
  await ctx1.close();

  // Test 2: Alert preferences — shared via localStorage.
  const ctx2 = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const t2a = await ctx2.newPage();
  t2a.setDefaultTimeout(8000);
  await t2a.goto(ORIGIN);
  await t2a.getByText("Fresh").first().waitFor({ timeout: 15000 });
  // Write a synthetic alert directly to verify cross-tab storage sharing.
  await t2a.evaluate(() => {
    const key = "pulse:demo:alerts";
    const record = {
      state: {
        records: [
          {
            mode: "demo",
            id: "tab-test",
            direction: "above",
            threshold: "100",
            symbol: "DEMO1USDT",
            quoteAsset: "USDT",
          },
        ],
      },
      version: 1,
    };
    localStorage.setItem(key, JSON.stringify(record));
  });
  const alertsA = await ls(t2a, "pulse:demo:alerts");
  const t2b = await ctx2.newPage();
  t2b.setDefaultTimeout(8000);
  await t2b.goto(ORIGIN);
  await t2b.getByText("Fresh").first().waitFor({ timeout: 15000 });
  const alertsB = await ls(t2b, "pulse:demo:alerts");
  results.push({
    test: "alerts-cross-tab",
    storageShared: alertsA === alertsB,
    note: "Both tabs read same persisted alerts on hydration.",
  });
  await ctx2.close();

  // Test 3: Concurrent writes.
  const ctx3 = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const t3a = await ctx3.newPage();
  t3a.setDefaultTimeout(8000);
  const t3b = await ctx3.newPage();
  t3b.setDefaultTimeout(8000);
  await t3a.goto(ORIGIN);
  await t3a.getByText("Fresh").first().waitFor({ timeout: 15000 });
  await t3b.goto(ORIGIN);
  await t3b.getByText("Fresh").first().waitFor({ timeout: 15000 });
  await t3a.getByRole("button", { name: "Watchlist DEMO14 / USDT" }).click();
  await delay(300);
  await t3b.getByRole("button", { name: "Watchlist DEMO26 / USDT" }).click();
  await delay(300);
  const fA = await ls(t3a, "pulse:demo:watchlist");
  const fB = await ls(t3b, "pulse:demo:watchlist");
  results.push({
    test: "concurrent-writes",
    finalA: fA,
    finalB: fB,
    match: fA === fB,
    note: "Last write wins. Tab B overwrites A. Risk: one star lost.",
  });
  await ctx3.close();

  console.log("\n=== Two-tab isolation results ===");
  for (const r of results) console.log(JSON.stringify(r, null, 2));
  console.log("=== Done ===");
} finally {
  clearTimeout(guard);
  server.kill();
  await browser?.close();
}
