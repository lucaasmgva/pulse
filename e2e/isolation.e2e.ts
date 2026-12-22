import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, type TestInfo, test } from "@playwright/test";

// Record calls before CSP or application error handling can hide them.
async function observe(page: Page) {
  const hits: string[] = [];
  const context = page.context();
  const market = /(^|\.)binance\.(vision|com)\.?$/i;
  await context.route(
    (url) => market.test(url.hostname),
    (route) => {
      hits.push("network REST");
      return route.abort();
    },
  );
  await context.routeWebSocket(
    (url) => market.test(url.hostname),
    (socket) => {
      hits.push("network WS");
      return socket.close();
    },
  );
  page.on("console", (message) => {
    if (message.text().startsWith("market-attempt:")) hits.push(message.text());
  });
  await context.addInitScript(() => {
    function check(input: RequestInfo | URL, kind: string) {
      const url = new URL(
        input instanceof Request ? input.url : String(input),
        location.href,
      );
      if (/(^|\.)binance\.(vision|com)\.?$/i.test(url.hostname)) {
        console.error(`market-attempt:${kind}`);
        throw Error("Blocked by isolation test");
      }
    }
    const original = window.fetch;
    window.fetch = async (input, options) => {
      check(input, "REST");
      return original(input, options);
    };
    window.WebSocket = new Proxy(window.WebSocket, {
      construct(target, args, ctor) {
        check(args[0], "WS");
        return Reflect.construct(target, args, ctor);
      },
    });
  });
  return hits;
}

test("browser controls block both market transports before dispatch", async ({
  page,
}) => {
  const hits = await observe(page);
  await page.goto("about:blank");
  const results = await page.evaluate(async () => {
    const outcomes = await Promise.allSettled([
      fetch("https://data-api.binance.vision/api/v3/time"),
      Promise.resolve().then(
        () => new WebSocket("wss://data-stream.binance.vision/stream"),
      ),
    ]);
    return outcomes.map((result) => result.status);
  });
  expect(results).toEqual(["rejected", "rejected"]);
  expect(hits).toEqual(["market-attempt:REST", "market-attempt:WS"]);
});

function verifyLedger(file: string, pid: number | undefined, expectedRest = 0) {
  const events = readFileSync(file, "utf8").trim().split("\n");
  expect(events).toContain(`${pid}:0 ready`);
  const rest = events.filter((line) => line.endsWith(" REST"));
  expect(rest).toHaveLength(expectedRest);
  const groups = Map.groupBy(
    events.filter((line) => !rest.includes(line)),
    (line) => line.split(" ")[0],
  );
  for (const [id, lines] of groups) {
    expect(lines).toEqual([
      `${id} control-REST`,
      `${id} control-WS`,
      `${id} ready`,
    ]);
  }
}

async function withServer(
  page: Page,
  info: TestInfo,
  scenario: "control" | "demo",
  run: (origin: string) => Promise<void>,
) {
  test.setTimeout(60000);
  const hits = await observe(page);
  const port = String(31727 + info.parallelIndex);
  const origin = `http://127.0.0.1:${port}`;
  const file = info.outputPath("server-events.txt");
  const preload = pathToFileURL(resolve("e2e/network-guard.cjs")).href;
  const child = spawn(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      port,
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NODE_OPTIONS: `--import=${preload}`,
        NEXT_TELEMETRY_DISABLED: "1",
        VERCEL: "1",
        VERCEL_ENV: "production",
        PULSE_E2E: "0",
        PULSE_MODE: "live",
        PULSE_REDISTRIBUTION_APPROVED:
          scenario === "control" ? "true" : "invalid",
        PULSE_TEST_LEDGER: file,
      },
    },
  );
  const closed = once(child, "close");
  try {
    await expect
      .poll(
        async () => {
          try {
            return (
              await page.request.get(`${origin}/icon.svg`, { timeout: 1000 })
            ).status();
          } catch {
            return 0;
          }
        },
        { timeout: 15000 },
      )
      .toBe(200);
    verifyLedger(file, child.pid);
    await run(origin);
    expect(child.exitCode).toBeNull();
  } finally {
    child.kill();
    await closed;
    verifyLedger(file, child.pid, scenario === "control" ? 1 : 0);
    expect(hits).toEqual([]);
  }
}

test("server control records a blocked live snapshot even when the route catches it", async ({
  page,
}, info) => {
  await withServer(page, info, "control", async (origin) => {
    const result = await page.request.get(
      `${origin}/api/snapshot?profile=calm`,
      { maxRedirects: 0 },
    );
    expect(result.status()).toBe(503);
  });
});

test("unapproved production stays demo from SSR through navigation", async ({
  page,
}, info) => {
  await withServer(page, info, "demo", async (origin) => {
    await page
      .context()
      .addCookies([{ url: origin, name: "pulse-demo", value: "0" }]);
    const refresh = page.waitForResponse((r) =>
      r.url().startsWith(`${origin}/api/snapshot?`),
    );
    const home = await page.goto(`${origin}/?mode=live`);
    expect(home?.status()).toBe(200);
    expect(await home?.text()).toContain("DEMO26 / USDT");
    const snapshot = await refresh;
    expect(snapshot.status()).toBe(200);
    expect(await snapshot.json()).toMatchObject({
      source: "demo",
      text: expect.stringContaining("DEMO26USDT"),
    });
    await expect(page.getByText("Demo controls")).toBeVisible();
    await expect(page.getByRole("button", { name: "Try Binance" })).toHaveCount(
      0,
    );
    const waitForHistory = (symbol: string) =>
      page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          url.origin === origin &&
          url.pathname === "/api/klines" &&
          url.searchParams.get("symbol") === symbol
        );
      });
    const previous = waitForHistory("DEMO14USDT");
    await page.getByRole("link", { name: "Details DEMO14 / USDT" }).click();
    const first = await previous;
    expect(first.status()).toBe(200);
    expect(await first.json()).toMatchObject({
      source: "demo",
      symbol: "DEMO14USDT",
    });
    await expect(page.getByTestId("summary")).toContainText("120 candles");
    await expect(page.getByText(/Simulated candles/)).toBeVisible();
    const detail = `${origin}/coin/DEMO26USDT`;
    const history = waitForHistory("DEMO26USDT");
    // Force a previous-market response while the next market's listener is armed.
    const replay = await page.evaluate(async (url) => {
      const response = await fetch(url, { cache: "no-store" });
      return response.json();
    }, first.url());
    expect(replay).toMatchObject({ source: "demo", symbol: "DEMO14USDT" });
    expect((await page.goto(detail))?.status()).toBe(200);
    const candles = await history;
    expect(candles.status()).toBe(200);
    expect(await candles.json()).toMatchObject({
      source: "demo",
      symbol: "DEMO26USDT",
    });
    await expect(page.getByTestId("summary")).toContainText("120 candles");
    await expect(page).toHaveTitle(/DEMO26.*Pulse Demo/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /DEMO26USDT\/opengraph-image/,
    );
    const image = await page.request.get(`${detail}/opengraph-image`, {
      maxRedirects: 0,
    });
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toContain("image/png");
    expect((await image.body()).subarray(1, 4).toString()).toBe("PNG");
    const invalid = await page.goto(`${origin}/coin/INVALID`);
    expect(invalid?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Demo market not found" }),
    ).toBeVisible();
  });
});
