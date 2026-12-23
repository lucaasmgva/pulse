import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { progress } from "./progress.mjs";
import { session } from "./session.mjs";

// Separate Next project, sharing the installed modules, never an application route.
process.env.NEXT_TELEMETRY_DISABLED = "1";
const subscriptions = process.argv.includes("--subscriptions");
const cards = subscriptions || process.argv.includes("--cards");
const { cwd, output, resume, prior, batch, total, record } = session(
  subscriptions ? "subscriptions" : cards ? "cards" : "engine",
);
let completed = prior.filter((r) => r.round).length;
process.stdout.write(`Checkpoint: ${output} (${completed}/${total})\n`);
const cli = resolve("node_modules/next/dist/bin/next");
if (!resume) {
  for (const f of [
    "package.json",
    "tsconfig.json",
    "next.config.ts",
    "bench/browser.ts",
    "bench/experiment.ts",
    ...(cards ? ["bench/cards.tsx", "src/styles", "postcss.config.mjs"] : []),
    "src/features",
    "src/components",
    "src/lib",
  ])
    cpSync(resolve(f), join(cwd, f), {
      recursive: true,
      filter: (path) => !path.endsWith(".test.ts"),
    });
  mkdirSync(join(cwd, "src/app"));
  if (cards)
    cpSync(resolve("src/app/globals.css"), join(cwd, "src/app/globals.css"));
  writeFileSync(
    join(cwd, "src/app/layout.tsx"),
    `export default function Root({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}`,
  );
  writeFileSync(
    join(cwd, "src/app/page.tsx"),
    `'use client';${cards ? "import './globals.css';" : ""}import {useEffect} from 'react';import * as experiment from '../../bench/${cards ? "cards" : "browser"}';export default function Page(){useEffect(()=>{Object.assign(window,{experiment})},[]);return <main>Pulse experiment</main>}`,
  );
  execFileSync(
    process.execPath,
    [cli, "build", "--webpack", ...(cards ? ["--profile"] : [])],
    {
      cwd,
      stdio: "inherit",
      timeout: 120000,
    },
  );
} else if (cards) {
  if (
    !readFileSync(join(cwd, "src/app/page.tsx"), "utf8").includes(
      "../../bench/cards",
    )
  )
    throw Error("Not a card build");
  for (const file of [
    "package.json",
    "bench/cards.tsx",
    "bench/browser.ts",
    "bench/experiment.ts",
    "src/features/feed/market.ts",
    "src/features/feed/market-store.ts",
    "src/features/feed/demo.ts",
    "src/features/feed/contracts.ts",
    "src/features/alerts/engine.ts",
    "src/features/market/price-card.tsx",
    "src/features/market/series.ts",
    "src/styles/tokens.css",
    "src/app/globals.css",
  ]) {
    if (!readFileSync(resolve(file)).equals(readFileSync(join(cwd, file))))
      throw Error(`Benchmark input changed: ${file}`);
  }
}
const server = spawn(
  process.execPath,
  [cli, "start", "-H", "127.0.0.1", "-p", "31726"],
  { cwd, stdio: "inherit" },
);
let browser;
const timeout = setTimeout(
  () => {
    server.kill();
    browser?.close();
    process.exitCode = 1;
  },
  cards ? 2100000 : 1350000,
);
try {
  await delay(1800);
  if (server.exitCode !== null) throw new Error("Server failed");
  browser = await chromium.launch({ headless: false });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  await page.goto("http://127.0.0.1:31726");
  await page.waitForFunction(() => window.experiment);
  const display = await page.evaluate(() => [screen.width, screen.height]);
  if (
    resume &&
    (prior[0].browser !== browser.version() ||
      String(display) !== String(prior[0].display))
  )
    throw Error("Browser or display mismatch");
  record({
    resumedAt: completed,
    browser: browser.version(),
    display,
    calibration: await page.evaluate(() => window.experiment.calibration()),
  });
  const run = (scenario, policy, ms) =>
    page.evaluate(
      ([s, p, d]) => window.experiment.run(s, p, d),
      [scenario, policy, ms],
    );
  const policies = subscriptions
    ? ["granular", "broad"]
    : ["item", "message", "frame"];
  for (const policy of policies)
    if (
      !prior.some(
        (r) => r.scenario === "calm" && (r.variant ?? r.policy) === policy,
      )
    )
      record(await run("calm", policy, 2000));
  for (const { round, scenario, variant: policy } of batch) {
    const label = `${completed}/${total} saved | Run ${completed + 1}/${total} | ${scenario} / ${policy}`;
    process.stdout.write(`${label}\n`);
    await page.evaluate(progress, { label, phase: "Warmup", seconds: 5 });
    await run(scenario, policy, 5000);
    await page.evaluate(progress, {
      label,
      phase: "Measuring",
      seconds: 30,
    });
    const result = await run(scenario, policy, 30000);
    record({ round, variant: policy, ...result });
    completed++;
  }
  await page.evaluate(progress, {
    label: `${completed}/${total} saved`,
    phase: completed === total ? "Complete" : "Batch saved",
    seconds: 0,
  });
  await delay(1500);
} finally {
  clearTimeout(timeout);
  server.kill();
  await browser?.close();
  process.stdout.write(`Results: ${output}\n`);
}
