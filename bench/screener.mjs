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
const cwd = mkdtempSync(resolve(".next/e3-"));
const output = join(cwd, "runs.jsonl");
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
// Instrument only the isolated copy; fail closed if the integration points move.
const file = join(cwd, "src/features/market/screener.tsx");
let source = readFileSync(file, "utf8");
function patch(before, after) {
  if (source.split(before).length !== 2)
    throw Error(`Check insertion: ${before}`);
  source = source.replace(before, after);
}
patch(
  "<VirtualBody rows={rows} session={session} viewport={viewport} />",
  `{location.pathname==='/' && new URLSearchParams(location.search).has('full') ? <tbody>{rows.map((row,index)=><MarketRow key={row.id} index={index} session={session} pair={row.original.pair}/>)}</tbody>:<VirtualBody rows={rows} session={session} viewport={viewport}/>}`,
);
patch(
  "const rows = table.getRowModel().rows;",
  `const rows = timed('model',()=>table.getRowModel().rows);`,
);
patch(
  "filterPairs(data, q, move)",
  `timed('filter',()=>filterPairs(data,q,move))`,
);
patch(
  "const select = session.view.select(pair.symbol);",
  `const read=session.view.select(pair.symbol);const select=(state:Parameters<typeof read>[0])=>{performance.mark('selection');return read(state)};`,
);
source += `\nfunction timed<T,>(name:string,fn:()=>T){const start=performance.now();const value=fn();performance.measure(name,{start});return value}\n`;
writeFileSync(file, source);
const cli = resolve("node_modules/next/dist/bin/next");
execFileSync(process.execPath, [cli, "build", "--webpack"], {
  cwd,
  timeout: 120000,
  stdio: "inherit",
});
const server = spawn(
  process.execPath,
  [cli, "start", "-H", "127.0.0.1", "-p", "31727"],
  { cwd, stdio: "inherit" },
);
let browser;
const timeout = setTimeout(() => {
  server.kill();
  browser?.close();
  process.exitCode = 1;
}, 240000);
function record(row) {
  appendFileSync(output, `${JSON.stringify(row)}\n`, { flush: true });
}
try {
  await delay(1800);
  if (server.exitCode !== null) throw Error("Server failed");
  browser = await chromium.launch({ headless: false });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(10000);
  process.stdout.write(`${output}\n`);
  record({
    browser: browser.version(),
    build: readFileSync(join(cwd, ".next/BUILD_ID"), "utf8"),
    node: process.version,
  });
  for (let round = 1; round <= 5; round++)
    for (const profile of ["calm", "burst"])
      for (const full of round % 2 ? [true, false] : [false, true]) {
        await page.goto(`http://127.0.0.1:31727/${full ? "?full=1" : ""}`);
        if (profile === "burst")
          await page
            .getByRole("button", { name: "Burst", exact: true })
            .click();
        const size = profile === "burst" ? 300 : 30;
        await page
          .locator(`table[aria-rowcount="${size + 1}"] th[scope=row]`)
          .first()
          .waitFor();
        await page.locator("#screener").scrollIntoViewIfNeeded();
        await delay(2300);
        const result = await page.evaluate(async (n) => {
          const table = document.querySelector("table");
          const box = table.parentElement;
          const input = document.querySelector("input[type=search]");
          const buttons = table.querySelectorAll("button");
          const accepted = () =>
            Number(
              [...document.querySelectorAll("p")]
                .find((p) => p.textContent.includes("Accepted items:"))
                .textContent.match(/Accepted items: ([\d,]+)/)[1]
                .replaceAll(",", ""),
            );
          const frame = () =>
            new Promise((resolve) => requestAnimationFrame(resolve));
          const latencies = [];
          const frames = [];
          let running = true;
          let hidden = document.hidden;
          const start = performance.now();
          let last = start;
          const before = accepted();
          performance.clearMarks();
          performance.clearMeasures();
          function track() {
            const now = performance.now();
            frames.push(now - last);
            last = now;
            hidden ||= document.hidden;
            if (running) requestAnimationFrame(track);
          }
          requestAnimationFrame(track);
          const dom = table.querySelectorAll("*").length;
          async function action(fn, ready) {
            const t = performance.now();
            fn();
            do {
              await frame();
              if (performance.now() - t > 1500)
                throw Error(`Interaction timeout: ${fn}`);
            } while (!ready());
            latencies.push(performance.now() - t);
          }
          function search(q) {
            Object.getOwnPropertyDescriptor(
              HTMLInputElement.prototype,
              "value",
            ).set.call(input, q);
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
          for (let i = 0; i < 3; i++) {
            while (performance.now() - start < i * 1400) await frame();
            await action(
              () => search("demo2"),
              () =>
                table.getAttribute("aria-rowcount") ===
                String(n === 30 ? 12 : 112),
            );
            await action(
              () => search(""),
              () => table.getAttribute("aria-rowcount") === String(n + 1),
            );
            await action(
              () => buttons[1].click(),
              () =>
                buttons[1].parentElement.getAttribute("aria-sort") ===
                "descending",
            );
            await action(
              () => {
                box.scrollTop = box.scrollHeight;
              },
              () =>
                table.querySelector(`tr[aria-rowindex="${n + 1}"]`) &&
                box.scrollTop > 0,
            );
            await action(
              () => {
                box.scrollTop = 0;
              },
              () =>
                table.querySelector('tr[aria-rowindex="2"]') &&
                box.scrollTop === 0,
            );
            await action(
              () => buttons[0].click(),
              () =>
                buttons[0].parentElement.getAttribute("aria-sort") ===
                  "ascending" &&
                table
                  .querySelector("th[scope=row]")
                  ?.textContent.includes("DEMO1 /"),
            );
          }
          while (performance.now() - start < 4200) await frame();
          running = false;
          const total = (name) =>
            performance
              .getEntriesByName(name)
              .reduce((sum, e) => sum + e.duration, 0);
          const p95 = (a) =>
            [...a].sort((a, b) => a - b)[Math.ceil(a.length * 0.95) - 1];
          return {
            dom,
            elapsed: performance.now() - start,
            accepted: accepted() - before,
            hidden,
            filter: total("filter"),
            model: total("model"),
            selections: performance.getEntriesByName("selection").length,
            frames: frames.length,
            frame95: p95(frames),
            latency95: p95(latencies),
            latencies,
          };
        }, size);
        if (result.hidden || !result.accepted || !result.selections)
          throw Error("Invalid trial");
        record({ round, profile, full, ...result });
        process.stdout.write(`${round} ${profile} ${full} ${result.dom}\n`);
      }
} finally {
  clearTimeout(timeout);
  server.kill();
  await browser?.close();
}
