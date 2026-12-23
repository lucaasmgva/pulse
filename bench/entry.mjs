import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, release } from "node:os";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { observe, snapshot } from "./entry-browser.mjs";
import { cls, plan, q, resume } from "./entry-stats.mjs";
import { fingerprint } from "./session.mjs";

const option = (name) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const prior = option("resume"),
  id = prior ?? randomUUID(),
  limit = Number(option("limit") ?? 4);
if (
  !/^[a-f0-9-]{36}$/.test(id) ||
  !Number.isInteger(limit) ||
  limit < 1 ||
  limit > 8
)
  throw Error("Invalid batch");
const output = resolve(`bench/entry-${id}.jsonl`);
const build = readFileSync(resolve(".next/BUILD_ID"), "utf8").trim();
const hash = createHash("sha256")
  .update(fingerprint())
  .update(readFileSync(resolve("e2e/live-server.cjs")))
  .digest("hex");
process.env.NEXT_TELEMETRY_DISABLED = "1";
const servers = [
  [
    "demo",
    [
      resolve("node_modules/next/dist/bin/next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "31725",
    ],
  ],
  ["live", [resolve("e2e/live-server.cjs")]],
].map(([mode, args]) =>
  spawn(process.execPath, args, {
    env: { ...process.env, PULSE_MODE: mode, PULSE_E2E: "0" },
    stdio: "inherit",
  }),
);
let browser;
const timeout = setTimeout(() => {
  for (const s of servers) s.kill();
  browser?.close();
  process.exitCode = 1;
}, 260000);
const tags = new Map();
async function trial(row) {
  const { mode, profile, width } = row,
    live = mode === "live",
    burst = profile === "burst";
  const origin = `http://127.0.0.1:${live ? 31726 : 31725}`,
    path = `/coin/${live ? "BTC" : "DEMO14"}USDT`;
  const samples = [];
  let actions;
  for (const home of !live && burst
    ? [true]
    : row.round % 2
      ? [true, false]
      : [false, true]) {
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      serviceWorkers: "block",
      extraHTTPHeaders: live ? { "x-live-case": `bench-${profile}` } : {},
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (req) => {
      if (new URL(req.url()).origin !== origin)
        errors.push("Unexpected network");
    });
    page.on("response", (res) => {
      if (res.status() >= 400) errors.push(String(res.status()));
    });
    await page.addInitScript(observe, { live, burst });
    async function collect(kind, start = 0) {
      const soft = kind === "link" || kind === "switch";
      if (kind !== "home" && kind !== "switch")
        await page.waitForFunction(
          () => window.entryProbe.marks.frame && window.entryProbe.marks.data,
        );
      await wait(2100);
      const data = await page.evaluate(snapshot);
      const { frames, shifts, marks, js, ...rest } = data;
      const filtered = js.filter((j) => j.start >= start);
      for (const j of filtered) {
        if (!tags.has(j.file)) throw Error(`Unknown resource ${j.file}`);
        j.tags = tags.get(j.file);
      }
      const times = frames.filter((t) => t >= start);
      const intervals = times
        .slice(1)
        .map((t, i) => Math.round((t - times[i]) * 100) / 100);
      if (
        data.hidden ||
        errors.length ||
        data.errors.length ||
        data.sockets !== Number(live) ||
        (live && !data.packets) ||
        (!soft && (!data.lcp || !data.fcp || !data.ttfb || !filtered.length)) ||
        (kind === "warm" &&
          !filtered.some(
            (j) => j.tags.includes("chart") && !j.transfer && j.decoded,
          ))
      )
        throw Error(`Invalid ${kind}: ${JSON.stringify({ errors, ...rest })}`);
      samples.push({
        ...rest,
        kind,
        start,
        js: filtered,
        marks,
        intervals,
        p95: q(intervals, 0.95),
        shifts: shifts.filter(([t]) => t >= start),
        ...(soft ? { ttfb: null, lcp: null, fcp: null } : {}),
        cls: cls(shifts.filter(([t]) => t >= start)),
      });
    }
    try {
      await page.goto(origin + (home ? "/" : path));
      if (home) {
        await page
          .locator(`a[aria-label^=Details][href="${path}"]`)
          .first()
          .waitFor();
        if (!live && burst) {
          const start = await page.evaluate(() => performance.now());
          await page
            .getByRole("button", { name: "Burst", exact: true })
            .click();
          await page.locator('table[aria-rowcount="301"]').waitFor();
          await collect("switch", start);
        } else await collect("home");
        const start = await page
          .locator(`a[aria-label^=Details][href="${path}"]`)
          .first()
          .evaluate((el) => {
            window.entryProbe.reset();
            const t = performance.now();
            el.click();
            return t;
          });
        await collect("link", start);
        actions = await page.evaluate(() => window.entryProbe.actions());
        const end = await page.evaluate(snapshot);
        const frames = end.frames.filter((t) => t >= actions.start);
        actions.intervals = frames
          .slice(1)
          .map((t, i) => Math.round((t - frames[i]) * 100) / 100);
        if (
          end.hidden ||
          errors.length ||
          end.errors.length ||
          end.sockets !== Number(live)
        )
          throw Error("Invalid interaction");
      } else {
        await collect("cold");
        await page.goto("about:blank");
        await page.goto(origin + path);
        await collect("warm");
      }
    } finally {
      await page.close();
    }
  }
  return { ...row, samples, actions };
}
try {
  await wait(2200);
  if (servers.some((s) => s.exitCode !== null)) throw Error("Server startup");
  browser = await chromium.launch({
    headless: false,
    args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const bodies = [];
  page.on("response", (res) => {
    if (new URL(res.url()).pathname.endsWith(".js"))
      bodies.push(
        res.text().then((text) => {
          const labels = [];
          for (const [name, marker] of [
            ["demo", "Invalid demo seed or duration"],
            ["live", "data-stream.binance.vision"],
            ["chart", "recharts-line"],
          ])
            if (text.includes(marker)) labels.push(name);
          tags.set(new URL(res.url()).pathname.split("/").at(-1), labels);
        }),
      );
  });
  await page.addInitScript(observe, { live: false, burst: false });
  await page.goto("http://127.0.0.1:31725/");
  await wait(1200);
  await page.goto("http://127.0.0.1:31725/coin/DEMO14USDT");
  await page.waitForFunction(() => window.entryProbe.marks.frame, null, {
    timeout: 10000,
  });
  await wait(2200);
  await Promise.all(bodies);
  const { frames, hidden } = await page.evaluate(snapshot);
  const hzMs = q(
    frames
      .slice(-120)
      .map((t, i, a) => t - (a[i - 1] ?? t))
      .slice(1),
    0.5,
  );
  const screen = await page.evaluate(() => [
    window.screen.width,
    window.screen.height,
    devicePixelRatio,
  ]);
  await page.close();
  if (hidden || frames.length < 120 || Math.abs(hzMs - 1000 / 60) >= 1)
    throw Error("Calibration failed");
  const environment = {
    id,
    build,
    hash,
    node: process.version,
    cpu: cpus()[0].model,
    os: release(),
    browser: browser.version(),
    screen,
  };
  const identity = createHash("sha256")
    .update(JSON.stringify(environment))
    .digest("hex");
  const pending = prior
    ? resume(readFileSync(output, "utf8"), identity)
    : plan();
  if (!prior) writeFileSync(output, "", { flag: "wx" });
  const save = (data) =>
    appendFileSync(
      output,
      `${JSON.stringify({ identity, at: new Date().toISOString(), ...data })}\n`,
      { flush: true },
    );
  process.stdout.write(
    `${output} ${JSON.stringify(environment)} ${hzMs} ${JSON.stringify([...tags].filter(([, v]) => v.length))}\n`,
  );
  save({ type: "batch", ...environment, hzMs });
  for (const row of pending.slice(0, limit)) {
    try {
      const result = await trial(row);
      save({ type: "trial", ...result });
      process.stdout.write(`${row.key} saved\n`);
    } catch (error) {
      save({
        type: "failure",
        key: row.key,
        reason: error.message.slice(0, 350),
      });
      throw error;
    }
  }
} finally {
  clearTimeout(timeout);
  for (const s of servers) s.kill();
  await browser?.close();
}
