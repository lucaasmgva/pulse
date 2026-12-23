import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

// Keep the renderer running while detaching Playwright's focus emulation.
export function nativeTabs() {
  const dir = mkdtempSync(join(tmpdir(), "pulse-tabs-"));
  const child = spawn(
    chromium.executablePath(),
    [
      `--user-data-dir=${dir}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-features=CalculateNativeWinOcclusion",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const file = join(dir, "DevToolsActivePort");
  let browser, endpoint;
  async function connect() {
    for (let i = 0; i < 100 && !existsSync(file); i++) await delay(100);
    const [port, path] = readFileSync(file, "utf8").trim().split(/\r?\n/);
    endpoint = `ws://127.0.0.1:${port}${path}`;
    browser = await chromium.connectOverCDP(endpoint, {
      noDefaults: true,
      timeout: 10000,
    });
    const context = browser.contexts()[0];
    context.setDefaultTimeout(10000);
    return context;
  }
  async function suspend(page, other) {
    await page.bringToFront();
    const id = async (p) => {
      const s = await p.context().newCDPSession(p);
      const { targetInfo } = await s.send("Target.getTargetInfo");
      await s.detach();
      return targetInfo.targetId;
    };
    const targetId = await id(page),
      background = await id(other);
    await page.evaluate(() => {
      window.lifecycle = [];
      const controller = new AbortController();
      for (const name of ["visibilitychange", "freeze", "resume"])
        document.addEventListener(
          name,
          (event) => {
            window.lifecycle.push([name, document.hidden, event.isTrusted]);
            if (!document.hidden) controller.abort();
          },
          { signal: controller.signal },
        );
    });
    await browser.close();
    const socket = new WebSocket(endpoint);
    try {
      await once(socket, "open", { signal: AbortSignal.timeout(5000) });
      let sequence = 0;
      // Exactly one outstanding command; ignore protocol notifications.
      function send(method, params, sessionId) {
        return new Promise((resolve, reject) => {
          const id = ++sequence;
          const timer = setTimeout(() => reject(Error(method)), 8000);
          socket.onmessage = (event) => {
            const reply = JSON.parse(event.data);
            if (reply.id !== id) return;
            clearTimeout(timer);
            if (reply.error) reject(Error(reply.error.message));
            else resolve(reply.result);
          };
          socket.send(JSON.stringify({ method, params, id, sessionId }));
        });
      }
      const { sessionId } = await send("Target.attachToTarget", {
        targetId,
        flatten: true,
      });
      const evaluate = async (expression) =>
        (
          await send(
            "Runtime.evaluate",
            { expression, returnByValue: true },
            sessionId,
          )
        ).result.value;
      await send("Target.activateTarget", { targetId: background });
      await delay(1000);
      const hidden = await evaluate(
        '({hidden:document.hidden, rows:document.querySelectorAll("tbody tr").length, accepted:document.body.textContent.match(/Accepted items: [0-9,]+/)?.[0]})',
      );
      assert.equal(hidden.hidden, true);
      await send("Page.setWebLifecycleState", { state: "frozen" }, sessionId);
      await delay(2000);
      await send("Page.setWebLifecycleState", { state: "active" }, sessionId);
      assert.equal(await evaluate("window.lifecycle.at(-1)?.[0]"), "resume");
      await send("Page.bringToFront", {}, sessionId);
      const deadline = performance.now() + 8000;
      let events = await evaluate("window.lifecycle");
      while (events.length < 4 && performance.now() < deadline) {
        await delay(100);
        events = await evaluate("window.lifecycle");
      }
      assert.deepEqual(events, [
        ["visibilitychange", true, true],
        ["freeze", true, true],
        ["resume", true, true],
        ["visibilitychange", false, true],
      ]);
      const context = await connect();
      const pages = new Map();
      for (const p of context.pages()) pages.set(await id(p), p);
      return {
        page: pages.get(targetId),
        other: pages.get(background),
        events,
        hidden,
      };
    } finally {
      socket.close();
    }
  }
  async function close() {
    try {
      await browser?.close();
    } finally {
      if (child.exitCode === null && !child.signalCode) {
        const done = once(child, "exit");
        child.kill();
        await done;
      }
      rmSync(dir, { recursive: true, maxRetries: 5 });
    }
  }
  return { connect, suspend, close };
}
