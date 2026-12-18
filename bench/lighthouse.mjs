// Run against the production server on loopback. Requires Chromium from Playwright.
// Usage: pnpm build && node bench/lighthouse.mjs
import { execSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

process.env.NEXT_TELEMETRY_DISABLED = "1";
const cli = resolve("node_modules/next/dist/bin/next");
const port = 31732;
const chromium = JSON.parse(
  execSync(
    "node -e \"import{chromium}from'@playwright/test';console.log(JSON.stringify(chromium.executablePath()))\" --input-type=module",
    { encoding: "utf8", timeout: 8000 },
  ),
);
const dir = resolve(".next/lighthouse");
mkdirSync(dir, { recursive: true });
const server = spawn(
  process.execPath,
  [cli, "start", "-H", "127.0.0.1", "-p", String(port)],
  { stdio: "inherit" },
);
const timeout = setTimeout(() => {
  server.kill();
  process.exitCode = 1;
}, 600000);
const budgets = [
  {
    path: "/*",
    resourceSizes: [{ resourceType: "script", budget: 1400 }],
    timings: [{ metric: "interactive", budget: 5000 }],
  },
];
try {
  await delay(2000);
  if (server.exitCode !== null) throw Error("Server failed");
  const routes = ["/", "/coin/DEMO14USDT"];
  writeFileSync(join(dir, "budgets.json"), JSON.stringify(budgets));
  for (const route of routes) {
    const name = route === "/" ? "home" : "detail";
    const args = [
      "--chrome-flags=--headless=new --no-sandbox",
      "--output=json",
      "--output=html",
      `--output-path=${join(dir, name)}`,
      `--budget-path=${join(dir, "budgets.json")}`,
      "--only-categories=performance,accessibility,best-practices",
      "--throttling-method=simulate",
      "--preset=desktop",
      "--port=0",
      `http://127.0.0.1:${port}${route}`,
    ];
    for (let i = 0; i < 3; i++) {
      try {
        const cmd = ["pnpm", "dlx", "lighthouse@12.6.0", ...args]
          .map((a) => (a.includes(" ") ? `"${a}"` : a))
          .join(" ");
        execSync(cmd, {
          stdio: ["ignore", "inherit", "inherit"],
          timeout: 120000,
          env: { ...process.env, CHROME_PATH: chromium },
        });
      } catch {
        // pnpm dlx may exit non-zero from stderr warnings; check the report.
      }
      try {
        JSON.parse(readFileSync(join(dir, `${name}.report.json`), "utf8"));
        break;
      } catch {
        if (i === 2) throw Error(`Lighthouse failed for ${route}`);
        console.log(`Retry ${i + 1}`);
        await delay(2000);
      }
    }
    const report = JSON.parse(
      readFileSync(join(dir, `${name}.report.json`), "utf8"),
    );
    const scores = {
      performance: report.categories.performance.score * 100,
      accessibility: report.categories.accessibility.score * 100,
      bestPractices: report.categories["best-practices"].score * 100,
      lcp: report.audits["largest-contentful-paint"].numericValue,
      cls: report.audits["cumulative-layout-shift"].numericValue,
      tti: report.audits.interactive.numericValue,
    };
    console.log(name, scores);
    writeFileSync(
      join(dir, `${name}.scores.json`),
      JSON.stringify(scores, null, 2),
    );
  }
} finally {
  clearTimeout(timeout);
  server.kill();
}
