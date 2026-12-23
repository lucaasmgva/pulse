import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { expect } from "@playwright/test";
import { nativeTabs } from "./native-tabs.mjs";

const origin = "http://127.0.0.1:31731";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const panel = (page) => page.getByRole("region", { name: "Price alerts" });
const star = (page, n) => button(page, `Watchlist DEMO${n} / USDT`);
const rule = (page, value) =>
  panel(page).getByText(`DEMO1USDT ≥ ${value} USDT`, { exact: true });
const state = (page, key) =>
  page.evaluate(
    (k) => JSON.parse(localStorage.getItem(`pulse:demo:${k}`)).state,
    key,
  );
async function record(page, value) {
  const { records } = await state(page, "alerts");
  assert.equal(records.length, 1);
  assert.equal(records[0].symbol, "DEMO1USDT");
  assert.equal(records[0].threshold, value);
  return records[0].id;
}
async function installProbe(page) {
  await page.addInitScript(() => {
    window.calls = [];
    window.notices = [];
    new MutationObserver((records) => {
      for (const record of records) {
        const target =
          record.target.nodeType === Node.TEXT_NODE
            ? record.target.parentElement
            : record.target;
        if (
          target?.closest?.("[aria-live=polite]") &&
          target.textContent.includes("Demo alert:")
        )
          window.notices.push(target.textContent);
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    window.Notification = class {
      static permission = "granted";
      static async requestPermission() {
        window.calls.push("request");
        return "granted";
      }
      constructor() {
        window.calls.push("sent");
      }
    };
  });
}
async function load(page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await installProbe(page);
  await page.goto(origin);
  await page.getByText("Fresh").first().waitFor();
}
async function checkCalls(page) {
  expect(await page.evaluate(() => window.calls)).toEqual([]);
}
async function verifyConflict(page, action, text) {
  const statuses = await page.getByRole("status").evaluateAll((nodes) => {
    window.initialStatuses = new Set(
      nodes.filter((node) => !node.textContent.trim()),
    );
    return nodes.length;
  });
  await action();
  const warning = page.getByRole("status").filter({ hasText: text });
  await expect(warning).toBeVisible();
  assert.ok(
    await warning.evaluate((node) => window.initialStatuses.has(node)),
    `Status created too late: ${text} (${statuses} initial statuses)`,
  );
  await expect(warning).toHaveAttribute("aria-atomic", "true");
  assert.match(await warning.ariaSnapshot(), text);
}
async function edit(page, value) {
  await button(page, "Edit").click();
  await panel(page)
    .getByRole("textbox", { name: "Threshold (USDT)" })
    .fill(value);
  await button(page, "Save changes").click();
  await expect(rule(page, value)).toBeVisible();
}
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
  {
    stdio: "inherit",
    env: { ...process.env, PULSE_MODE: "demo", NEXT_TELEMETRY_DISABLED: "1" },
  },
);
const tabs = nativeTabs();
const guard = setTimeout(() => {
  server.kill();
  void tabs.close();
  process.exitCode = 1;
}, 120000);
try {
  await delay(2000);
  assert.equal(server.exitCode, null);
  const context = await tabs.connect();
  let a = context.pages()[0],
    b = await context.newPage();
  await load(a);
  await load(b);
  await star(a, 14).click();
  await expect(star(a, 14)).toHaveAttribute("aria-pressed", "true");
  await button(a, "Prepare 99").click();
  await button(a, "Create alert").click();
  await expect(rule(a, "100")).toBeVisible();
  const id = await record(a, "100");
  assert.ok(id);
  assert.equal(await record(b, "100"), id);
  assert.deepEqual((await state(b, "watchlist")).symbols, ["DEMO14USDT"]);
  await expect(star(b, 14)).toHaveAttribute("aria-pressed", "false");
  await expect(rule(b, "100")).toHaveCount(0);
  await verifyConflict(
    b,
    () => star(b, 26).click(),
    /Watchlist changed in another tab/,
  );
  await expect(star(b, 26)).toHaveAttribute("aria-pressed", "true");
  assert.deepEqual((await state(a, "watchlist")).symbols, ["DEMO14USDT"]);
  await checkCalls(b);
  await b.reload();
  await expect(star(b, 14)).toHaveAttribute("aria-pressed", "true");
  await expect(star(b, 26)).toHaveAttribute("aria-pressed", "false");
  await star(b, 26).click();
  await expect(star(b, 26)).toHaveAttribute("aria-pressed", "true");
  await expect(rule(b, "100")).toBeVisible();
  await edit(a, "105");
  assert.equal(await record(b, "105"), id);
  await expect(rule(b, "100")).toBeVisible();
  await verifyConflict(
    b,
    () => edit(b, "100.0"),
    /Alerts changed in another tab/,
  );
  assert.equal(await record(a, "105"), id);
  await expect(rule(a, "105")).toBeVisible();
  await checkCalls(b);
  await b.reload();
  await expect(rule(b, "105")).toBeVisible();
  await edit(b, "100");
  assert.equal(await record(a, "100"), id);
  await checkCalls(a);
  await a.reload();
  await expect(rule(a, "100")).toBeVisible();
  await expect(star(a, 14)).toHaveAttribute("aria-pressed", "true");
  await expect(star(a, 26)).toHaveAttribute("aria-pressed", "true");
  console.log(
    "Stale writes blocked, warnings visible, reload and reapply: passed",
  );
  const result = await tabs.suspend(a, b);
  a = result.page;
  b = result.other;
  await expect(rule(a, "100")).toBeVisible();
  for (const p of [a, b]) {
    await p.bringToFront();
    await button(p, "Prepare 99").click();
    await expect(button(p, "Run crossing")).toBeEnabled();
    assert.equal(await record(p, "100"), id);
  }
  for (const p of [a, b]) {
    await p.bringToFront();
    await button(p, "Run crossing").click();
    await expect(panel(p).getByText(/Triggered ·/)).toHaveCount(1);
    await expect(panel(p).locator("[aria-live=polite]")).toContainText(
      "Demo alert: DEMO1USDT crossed 100 at 101 USDT",
    );
    await expect(button(p, "Run crossing")).toBeDisabled();
    await checkCalls(p);
  }
  const announcements = [];
  for (const p of [a, b]) {
    const notices = await p.evaluate(() => window.notices);
    assert.equal(notices.length, 1);
    announcements.push(notices.length);
    await checkCalls(p);
    // CDP reconnect does not retain Playwright's document init scripts.
    await installProbe(p);
    await p.reload();
    await expect(panel(p).getByText(/Triggered ·/)).toHaveCount(1);
    await expect(panel(p).locator("[aria-live=polite]")).toBeEmpty();
    assert.deepEqual(await p.evaluate(() => window.notices), []);
    await checkCalls(p);
  }
  console.log(
    JSON.stringify({
      events: result.events,
      announcements,
      notificationCalls: 0,
      replayed: 0,
    }),
  );
} finally {
  clearTimeout(guard);
  server.kill();
  await tabs.close();
}
