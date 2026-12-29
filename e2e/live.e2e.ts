import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { checkSixCards } from "./market-grid";

test.use({ baseURL: "http://127.0.0.1:31726" });
test("exact market precedes substring unless a column is explicitly selected", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-live-case": "search" });
  await page.goto("/?q=SOLUSDT");
  const headers = page.getByRole("rowheader");
  const exact = ["SOL / USDT", "BNSOL / USDT"];
  await expect(headers).toHaveText(exact);
  const input = page.getByRole("searchbox");
  await input.fill(" sol / usdt ");
  await expect(headers).toHaveText(exact);
  await page.getByRole("button", { name: "Pair", exact: true }).click();
  await expect(page).toHaveURL(/sort=pair/);
  await expect(headers).toHaveText([...exact].reverse());
  await page.reload();
  await expect(headers).toHaveText([...exact].reverse());
  await page.getByRole("button", { name: "Use relevance" }).click();
  await expect(headers).toHaveText(exact);
  await expect(page).not.toHaveURL(/sort=/);
});
const connections = new WeakMap<object, number>();
const controlled = new WeakMap<
  object,
  { tick: () => void; drop: () => void }
>();
const commands = new WeakMap<object, string[]>();
test("live alert filter distinguishes the exact pair from a substring without reconnecting", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-live-case": "search" });
  await page.goto("/");
  await page.getByRole("button", { name: "Set alert for BNSOLUSDT" }).click();
  const pair = page.getByLabel("Alert pair");
  await expect(pair).toHaveValue("BNSOLUSDT");
  await page.getByLabel("Filter markets").fill("sol / usdt");
  await expect(pair).toHaveValue("SOLUSDT");
  await expect(pair.getByRole("option")).toHaveText([
    "SOL / USDT",
    "BNSOL / USDT",
  ]);
  await page.getByLabel("Threshold (USDT)").fill("101.50");
  await page.getByRole("button", { name: "Create alert", exact: true }).click();
  await expect(
    page.getByText("SOLUSDT ≥ 101.50 USDT", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Pending ·/)).toBeVisible();
  expect(connections.get(page)).toBe(1);
});
test.beforeEach(async ({ page }) => {
  const sent: string[] = [];
  commands.set(page, sent);
  await page.route("https://data-api.binance.vision/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/time"))
      return route.fulfill({ json: { serverTime: Date.now() } });
    if (
      url.pathname.endsWith("/klines") &&
      url.searchParams.get("symbol") === "BTCUSDT"
    )
      return route.fulfill({
        json: [
          [0, "97", "100", "96", "99", "1", 59999, "99", 1, "1", "99", "0"],
          [
            60000,
            "99",
            "102",
            "98",
            "101",
            "1",
            119999,
            "101",
            1,
            "1",
            "101",
            "0",
          ],
        ],
      });
    return route.abort();
  });
  await page.routeWebSocket(/wss:\/\/data-stream\.binance\.vision/, (ws) => {
    connections.set(page, (connections.get(page) ?? 0) + 1);
    ws.onMessage((raw) => {
      sent.push(String(raw));
      const { id, method, params } = JSON.parse(String(raw));
      ws.send(
        JSON.stringify({
          id,
          result: method === "LIST_SUBSCRIPTIONS" ? ["!miniTicker@arr"] : null,
        }),
      );
      if (method === "SUBSCRIBE" && params?.[0] === "btcusdt@depth10") {
        ws.send(
          JSON.stringify({
            stream: params[0],
            data: {
              lastUpdateId: 31,
              bids: [["98.99000000", "0.15000000"]],
              asks: [["99.01000000", "0.24000000"]],
            },
          }),
        );
      }
      if (method !== "LIST_SUBSCRIPTIONS") return;
      if (page.url().includes("silent")) {
        ws.send(
          JSON.stringify({
            stream: "!miniTicker@arr",
            data: [{ s: "BTCUSDT", c: "bad" }],
          }),
        );
        return;
      }
      const send = () =>
        ws.send(
          JSON.stringify({
            stream: "!miniTicker@arr",
            data: [
              {
                e: "24hrMiniTicker",
                E: Date.now() - 50,
                s: "BTCUSDT",
                o: "98",
                h: "102",
                l: "95",
                c: "101",
                v: "2",
                q: "199",
              },
            ],
          }),
        );
      if (page.url().includes("controlled")) {
        controlled.set(page, { tick: send, drop: () => ws.close() });
        return;
      }
      const timer = setInterval(send, 500);
      ws.onClose(() => clearInterval(timer));
    });
  });
});
test.describe("Live market navigation", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("detail keeps the mobile dock and links back to markets", async ({
    page,
  }) => {
    const home = "http://127.0.0.1:31738/";
    const dock = page.getByRole("navigation", { name: "Market shortcuts" });
    const back = page.getByRole("link", { name: "All markets", exact: true });
    const checkDock = async () => {
      await expect(dock).toHaveCSS("position", "fixed");
      await expect(dock).toBeInViewport({ ratio: 1 });
      await expect(dock).toHaveCSS("bottom", "0px");
    };
    await page.goto(`${home}coin/BTCUSDT`);
    await checkDock();
    await expect(back).toHaveCSS("width", "48px");
    await expect(back).toHaveCSS("height", "48px");
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(back.getByText("All markets")).toBeVisible();
    await expect(dock).not.toHaveCSS("position", "fixed");
    await page.setViewportSize({ width: 360, height: 800 });
    await dock.getByRole("link", { name: "Health" }).tap();
    await expect(page.locator("#health")).toBeInViewport();
    await checkDock();
    await back.tap();
    await expect(page).toHaveURL(home);
    await checkDock();
    await page
      .getByRole("link", { name: /Details BTC/ })
      .first()
      .click();
    await back.press("Enter");
    await expect(page).toHaveURL(home);
  });
});

test("live card price opens its market detail", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const price = page.getByRole("article").locator(".quote-value");
  await price.scrollIntoViewIfNeeded();
  const box = await price.boundingBox();
  if (!box) throw Error("Missing price");
  await page.mouse.click(box.x + 8, box.y + box.height / 2);
  await expect(page).toHaveURL("/coin/BTCUSDT");
});

test("production fixture without depth clearance stays chart-only", async ({
  page,
}) => {
  const sent = commands.get(page);
  if (!sent) throw Error("Missing commands");
  await page.setViewportSize({ width: 1440, height: 926 });
  await page.goto("http://127.0.0.1:31739");
  await page.getByRole("link", { name: /Details BTC/ }).click();
  await expect.poll(() => sent.join()).toContain("btcusdt@kline_1m");
  await expect(page.getByRole("region", { name: "Order book" })).toHaveCount(0);
  await page.getByRole("button", { name: "5m", exact: true }).click();
  await expect.poll(() => sent.join()).toContain("btcusdt@kline_5m");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("tab", { name: "Order Book" })).toHaveCount(0);
  expect(sent.join()).not.toContain("@depth");
});

for (const [mode, port] of [
  ["local", 31737],
  ["production fixture", 31738],
] as const) {
  test(`${mode} depth follows panel visibility and leaves demo isolated on both sides`, async ({
    page,
    request,
  }) => {
    const origin = `http://127.0.0.1:${port}`;
    const count = async () =>
      Number(await (await request.get(`${origin}/fixture-count`)).text());
    const before = await count();
    const sent = commands.get(page);
    if (!sent) throw Error("Missing commands");
    const actions = (stream: string) =>
      sent
        .map((raw) => JSON.parse(raw))
        .filter((c) => c.params?.includes(stream))
        .map((c) => c.method);
    const depth = () => actions("btcusdt@depth10");
    const book = page.getByRole("region", { name: "Order book" });
    const reads: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("binance.vision")) reads.push(r.url());
    });
    await page.setViewportSize({ width: 1440, height: 926 });
    await page.goto(origin);
    await expect(page.getByRole("article")).toContainText("101.00");
    expect(await count()).toBeGreaterThan(before);
    expect(depth()).toEqual([]);
    await page.getByRole("link", { name: /Details BTC/ }).click();
    await expect(book).toContainText("0.02 USDT");
    await expect(book).toContainText("BTCUSDT · Binance");
    await expect(book).toContainText("98.99");
    await expect(book).not.toContainText("98.99000000");
    await expect(
      book.getByRole("table", { name: "Bids" }).locator("tbody td"),
    ).toHaveText(["98.99Best bid", "0.15", "0.15"]);
    await expect.poll(() => actions("btcusdt@kline_1m")).toEqual(["SUBSCRIBE"]);
    await page.getByRole("button", { name: "5m", exact: true }).click();
    await expect.poll(() => actions("btcusdt@kline_5m")).toEqual(["SUBSCRIBE"]);
    expect(depth()).toEqual(["SUBSCRIBE"]);
    await expect(book.getByRole("status")).toContainText("Delayed", {
      timeout: 6500,
    });
    await expect(book).toContainText("98.99");
    await expect(page.getByRole("banner")).toContainText("Connected");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(depth).toEqual(["SUBSCRIBE", "UNSUBSCRIBE"]);
    await page.getByRole("tab", { name: "Order Book" }).click();
    await expect(book.getByRole("status")).toHaveText("Current");
    expect(actions("btcusdt@kline_5m")).toEqual(["SUBSCRIBE"]);
    expect(
      (
        await new AxeBuilder({ page })
          .include('[aria-label="Market detail"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.goBack();
    await expect
      .poll(depth)
      .toEqual(["SUBSCRIBE", "UNSUBSCRIBE", "SUBSCRIBE", "UNSUBSCRIBE"]);
    await expect
      .poll(() => actions("btcusdt@kline_5m"))
      .toEqual(["SUBSCRIBE", "UNSUBSCRIBE"]);
    expect(connections.get(page)).toBe(1);
    expect(reads.length).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Try demo" }).click();
    await expect(page.getByText("Demo controls")).toBeVisible();
    const baseline = await count();
    const browserReads = reads.length;
    await page.reload();
    await page
      .getByRole("link", { name: /Details DEMO14/ })
      .first()
      .click();
    await page.getByRole("tab", { name: "Order Book" }).click();
    await expect(book).toContainText("Simulated");
    await expect(book.getByRole("table")).toHaveCount(2);
    expect(await count()).toBe(baseline);
    expect(reads).toHaveLength(browserReads);
    expect(connections.get(page)).toBe(1);
  });
}
test("live SSR, refresh, prices, candles and demo isolation", async ({
  page,
}) => {
  const violations: string[] = [];
  page.on("pageerror", (error) => violations.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") violations.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(`CSP: ${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  const refresh = page.waitForResponse((r) =>
    r.url().includes("/api/snapshot"),
  );
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  expect(await response?.text()).toContain("99.00");
  expect((await (await refresh).json()).source).toBe("binance");
  await expect(page.getByRole("article")).toContainText("101.00");
  await expect(page.getByRole("table")).toContainText("BTC / USDT");
  await expect(page.getByText("Binance live", { exact: true })).toBeVisible();
  await expect(page.getByRole("banner")).toContainText(
    "Live · Binance · Connected",
  );
  await expect(
    page.getByRole("button", { name: "Try demo" }),
  ).toHaveAccessibleDescription(/simulated prices.*watchlist and alerts/);
  await page.getByRole("button", { name: "Watchlist BTC / USDT" }).click();
  await expect(
    page.getByRole("button", { name: "Watchlist (1)" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Details BTC/ }).click();
  await expect(page.getByTestId("summary")).toContainText("101.00");
  await expect(page.locator("figure path.recharts-line-curve")).toBeVisible();
  await expect(page.locator("figcaption")).toContainText(
    "Binance closing prices",
  );
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(page.getByText("Demo controls")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Try Binance" }),
  ).toHaveAccessibleDescription(/live Binance prices.*watchlist and alerts/);
  await expect(page.getByRole("article")).toHaveCount(6);
  await expect(
    page.getByRole("button", { name: "Watchlist (0)" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Watchlist DEMO14 / USDT" }).click();
  await page.getByRole("button", { name: "Try Binance" }).click();
  const btc = page.getByRole("article", { name: "BTC / USDT" });
  await expect(btc).toContainText("101.00");
  await expect(
    page.getByRole("button", { name: "Watchlist BTC / USDT" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByText("Demo controls")).toHaveCount(0);
  expect(violations).toEqual([]);
});
test("six cards form two desktop rows in Live", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-live-case": "six" });
  await page.goto("/?controlled=1");
  await page.locator("#screener").waitFor();
  await expect(page.locator(".market-grid")).not.toContainText(
    "Loading Binance candles",
  );
  await checkSixCards(page);
});
test("paging A to B to A preserves the accepted tick without a new observation", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-live-case": "seven" });
  await page.goto("/?controlled=1");
  const card = page.getByRole("article", { name: "BTC / USDT" });
  await expect(card).toContainText("Binance snapshot");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  for (const key of ["BTC", "ETH", "BNB", "SOL", "XRP", "ADA", "DOT"])
    await click(`Favorite ${key} / USDT`);
  await click("Watchlist (7)");
  controlled.get(page)?.tick();
  await expect(card).toContainText("Binance feed");
  await click("Next page");
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("article")).toContainText("Binance snapshot");
  await click("Previous page");
  await expect(card).toContainText("101.00");
  await expect(card).toContainText(/Received [1-9]\d*s ago/);
  await expect(card).toContainText("Binance feed");
  expect(connections.get(page)).toBe(1);
});
test("catalog watchlist requests history only for the visible page and reuses the feed", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-live-case": "seven" });
  const reads: string[] = [];
  await page.route("**/api/v3/klines?**", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    reads.push(params.get("symbol") ?? "");
    await route.fulfill({
      json: [0, 60000].map((t) => [
        t,
        "97",
        "100",
        "96",
        "99",
        "1",
        t + 59999,
        "99",
        1,
        "1",
        "99",
        "0",
      ]),
    });
  });
  await page.goto("/");
  const action = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const picks = ["BTC", "ETH", "BNB", "SOL", "XRP", "ADA"];
  await expect(page.getByRole("article").getByRole("img")).toHaveCount(6);
  expect([...reads].sort()).toEqual(picks.map((key) => `${key}USDT`).sort());
  for (const key of [...picks, "DOT"])
    await action(`Favorite ${key} / USDT`).click();
  await action("Watchlist (7)").click();
  await expect(page.getByText(/Page 1 of 2/)).toBeVisible();
  expect(reads).toHaveLength(6);
  await action("Next page").click();
  await expect(page.getByRole("article").getByRole("img")).toHaveCount(1);
  expect(reads.slice(6)).toEqual(["DOTUSDT"]);
  await action("Previous page").click();
  await expect(page.getByRole("article").getByRole("img")).toHaveCount(6);
  expect(reads).toHaveLength(7);
  await page.getByRole("link", { name: /Details BTC/ }).click();
  await expect(page).toHaveURL(/\/coin\/BTCUSDT$/);
  const detail = page.getByRole("region", { name: "Market detail" });
  await expect(
    detail.getByRole("button", { name: "Watchlist BTC / USDT" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(action("Watchlist (7)")).toBeVisible();
  expect(connections.get(page)).toBe(1);
});

test("keyboard return from detail focuses the market overview", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: /Details BTC/ });
  await link.press("Enter");
  await page
    .getByRole("link", { name: "All markets", exact: true })
    .press("Enter");
  await expect(page.locator("#overview")).toBeFocused();
  await link.press("Enter");
  await page.getByRole("region", { name: "Market detail" }).waitFor();
  await page.goBack();
  await expect(page.locator("#overview")).toBeFocused();
});

test("manual history recovery deduplicates clicks and restores minute refresh", async ({
  page,
}) => {
  await page.clock.install();
  const reads: string[] = [];
  let release = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v3/klines?**", async (route) => {
    const p = new URL(route.request().url()).searchParams;
    reads.push([p.get("symbol"), p.get("interval"), p.get("limit")].join(":"));
    if (reads.length === 1) return route.fulfill({ status: 503 });
    if (reads.length === 2) await pending;
    return route.fallback();
  });
  await page.goto("/?silent=1");
  const card = page.getByRole("article");
  const retry = card.getByRole("button", { name: "Retry history" });
  await expect(card).toContainText("History unavailable");
  await page.clock.fastForward(121000);
  expect(reads).toHaveLength(1);
  await expect(retry).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).include("article").analyze()).violations,
  ).toEqual([]);
  await expect(card.locator("a button,button a")).toHaveCount(0);
  try {
    await retry.press("Enter");
    await expect.poll(() => reads.length).toBe(2);
    await expect(retry).toBeDisabled();
    await retry.dispatchEvent("click");
    await expect(card).toContainText("History unavailable");
  } finally {
    release();
  }
  await expect(card.getByRole("img")).toBeVisible();
  await expect(retry).toHaveCount(0);
  await expect(card.getByRole("figure")).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Watchlist (0)" }),
  ).toBeVisible();
  expect(reads).toHaveLength(2);
  await page.clock.fastForward(61000);
  await expect.poll(() => reads).toEqual(Array(3).fill("BTCUSDT:1m:60"));
});
test("offline history waits for explicit recovery and permanent failures stop", async ({
  page,
}) => {
  await page.clock.install();
  let reads = 0;
  await page.route("**/api/v3/klines?**", (route) =>
    ++reads === 1 ? route.abort() : route.fulfill({ status: 400 }),
  );
  await page.goto("/?silent=1");
  const card = page.getByRole("article");
  const retry = card.getByRole("button", { name: "Retry history" });
  await expect(card).toContainText("History unavailable");
  const connectivity = (online: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(navigator, "onLine", { configurable: true, value });
      window.dispatchEvent(new Event(value ? "online" : "offline"));
    }, online);
  await connectivity(false);
  await expect(retry).toBeDisabled();
  await connectivity(true);
  await expect(retry).toBeEnabled();
  expect(reads).toBe(1);
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(card).toContainText("History unavailable");
  await page.clock.fastForward(121000);
  expect(reads).toBe(2);
});
test("history limit blocks other keys and expires without a replay", async ({
  page,
}) => {
  await page.clock.install();
  await page.setExtraHTTPHeaders({ "x-live-case": "six" });
  const reads: string[] = [];
  await page.route("**/api/v3/klines?**", (route) => {
    reads.push(new URL(route.request().url()).searchParams.get("symbol") ?? "");
    return reads.length === 1
      ? route.fulfill({
          status: 429,
          headers: {
            "Retry-After": "30",
            "Access-Control-Expose-Headers": "Retry-After",
          },
        })
      : route.fallback();
  });
  await page.goto("/?silent=1");
  const first = page.getByRole("article", { name: "BTC / USDT" });
  await expect(first).toContainText("History unavailable");
  await page.clock.runFor(2000);
  expect(reads).toEqual(["BTCUSDT"]);
  const retries = page
    .getByRole("article")
    .getByRole("button", { name: "Retry history" });
  await expect(retries).toHaveCount(6);
  await expect(retries.first()).toBeDisabled();
  await page.clock.fastForward(31000);
  await expect(retries.first()).toBeEnabled();
  expect(reads).toHaveLength(1);
  await first.getByRole("button", { name: "Retry history" }).click();
  await expect(first.getByRole("img")).toBeVisible();
  expect(reads).toEqual(["BTCUSDT", "BTCUSDT"]);
});
test("card history is cached while filtering and refreshes without ticks", async ({
  page,
}) => {
  let requests = 0;
  await page.clock.install();
  await page.route("**/api/v3/klines?**", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("symbol")).toBe("BTCUSDT");
    expect(params.get("interval")).toBe("1m");
    expect(params.get("limit")).toBe("60");
    requests++;
    if (requests === 1) return route.fallback();
    return route.fulfill({ status: 503 });
  });
  await page.goto("/?silent=1");
  const card = page.getByRole("article");
  const chart = card.getByRole("img", { name: /2 one-minute Binance candles/ });
  await expect(chart).toBeVisible();
  await expect(card).toContainText("Binance snapshot");
  await page.getByRole("button", { name: /Watchlist \(0\)/ }).click();
  await expect(chart).toHaveCount(0);
  await page.getByRole("button", { name: "Show all pairs" }).click();
  await expect(chart).toBeVisible();
  expect(requests).toBe(1);
  await page.clock.fastForward(61000);
  await expect(card).toContainText("Refresh unavailable");
  await expect(chart).toBeVisible();
  expect(requests).toBe(2);
});
test("snapshot age is not tick age; hidden minutes and a 429 do not cause replay", async ({
  page,
}) => {
  await page.clock.install();
  let count = 0;
  await page.route("**/api/v3/klines?**", (route) =>
    ++count === 1 ? route.fallback() : route.fulfill({ status: 429 }),
  );
  const snapshot = page.waitForResponse((r) =>
    r.url().includes("/api/snapshot"),
  );
  await page.goto("/?silent=1");
  expect(await (await snapshot).json()).toMatchObject({
    ageMs: 0,
    source: "binance",
  });
  const card = page.getByRole("article");
  await expect(card.getByRole("img")).toBeVisible();
  await expect(card).toContainText("Age unknown");
  await expect(card.locator("footer span:last-child")).toHaveText(
    "Age unknown",
  );
  const visible = (show: boolean) =>
    page.evaluate((show) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: show ? "visible" : "hidden",
      });
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: !show,
      });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    }, show);
  await visible(false);
  await page.clock.fastForward(181000);
  expect(count).toBe(1);
  await visible(true);
  await page.clock.runFor(2000);
  await expect(card).toContainText("Refresh unavailable");
  await visible(false);
  await visible(true);
  await page.clock.fastForward(10000);
  await expect(card.getByRole("img")).toBeVisible();
  expect(count).toBe(2);
  const retry = card.getByRole("button", { name: "Retry history" });
  await expect(retry).toBeDisabled();
  await page.clock.fastForward(111000);
  await expect(retry).toBeEnabled();
  expect(count).toBe(2);
  await retry.click();
  await expect.poll(() => count).toBe(3);
  await expect(card.getByRole("img")).toBeVisible();
});
test("six visible pairs share one history request per key and resume in slots", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-live-case": "six" });
  await page.clock.install();
  const symbols: string[] = [];
  await page.route("**/api/v3/klines?**", (route) => {
    symbols.push(
      new URL(route.request().url()).searchParams.get("symbol") ?? "",
    );
    return route.fulfill({
      json: [0, 60000].map((t) => [
        t,
        "97",
        "100",
        "96",
        "99",
        "1",
        t + 59999,
        "99",
        1,
        "1",
        "99",
        "0",
      ]),
    });
  });
  await page.goto("/?silent=1");
  await expect(page.getByRole("article").getByRole("img")).toHaveCount(6);
  expect(new Set(symbols).size).toBe(6);
  expect(symbols).toHaveLength(6);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
  await page.clock.runFor(500);
  await page.clock.fastForward(125000);
  expect(symbols).toHaveLength(6);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
  await page.clock.runFor(1500);
  await expect.poll(() => symbols.length).toBe(12);
  expect(new Set(symbols.slice(6)).size).toBe(6);
});
test("filtering cancels pending card history and demo does not resume it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = (url, init) => {
      if (String(url).includes("/api/v3/klines?"))
        init?.signal?.addEventListener("abort", () => {
          document.documentElement.dataset.cancelled = "yes";
        });
      return original(url, init);
    };
  });
  let release = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let count = 0;
  await page.route("**/api/v3/klines?**", async (route) => {
    count++;
    await pending;
    await route.abort();
  });
  try {
    await page.goto("/?silent=1");
    await expect.poll(() => count).toBe(1);
    await page.getByRole("button", { name: "Watchlist (0)" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-cancelled", "yes");
  } finally {
    release();
  }
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(page.getByRole("article")).toHaveCount(6);
  expect(count).toBe(1);
});
test("watchlist keeps each overview curve and tone after reordering and reload", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-live-case": "six" });
  await page.route("**/api/v3/klines?**", (route) =>
    route.fulfill({
      json: [0, 60000, 120000].map((t) => [
        t,
        "97",
        "100",
        "96",
        t === 60000 &&
        new URL(route.request().url()).searchParams.get("symbol") === "ETHUSDT"
          ? "96"
          : t
            ? "99"
            : "98",
        "1",
        t + 59999,
        "99",
        1,
        "1",
        "99",
        "0",
      ]),
    }),
  );
  await page.goto("/");
  const cards = page.getByRole("article");
  const color = (slot: number) =>
    cards
      .nth(slot)
      .locator("polyline")
      .evaluate((el) => getComputedStyle(el).stroke);
  const blue = await color(0);
  const violet = await color(1);
  expect(violet).not.toBe(blue);
  const firstPriceSize = () =>
    cards
      .first()
      .locator(".quote-value")
      .evaluate((el) => getComputedStyle(el).fontSize);
  const compactSize = await firstPriceSize();
  await expect(cards.nth(1).locator(".quote-value")).toHaveCSS(
    "font-size",
    compactSize,
  );
  const points = (slot: number) =>
    cards.nth(slot).locator("polyline").getAttribute("points");
  const btc = await points(0);
  const eth = await points(1);
  expect(eth).not.toBe(btc);
  for (const base of ["ETH", "BTC"]) {
    await page
      .getByRole("button", { name: `Watchlist ${base} / USDT` })
      .click();
  }
  const watchlist = page.getByRole("button", { name: "Watchlist (2)" });
  await watchlist.click();
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toHaveAccessibleName("ETH / USDT");
  const priceSize = await firstPriceSize();
  expect(Number.parseFloat(priceSize)).toBeGreaterThan(
    Number.parseFloat(compactSize),
  );
  for (const [index, card] of (await cards.all()).entries()) {
    const tone = index === 0 ? violet : blue;
    await expect(card.locator("polyline")).toHaveCSS("stroke", tone);
    await expect(card.locator(".asset-mark")).toHaveCSS("color", tone);
    expect(await points(index)).toBe(index === 0 ? eth : btc);
    await expect(card.locator(".quote-value")).toHaveCSS(
      "font-size",
      priceSize,
    );
    await expect(card.locator("polygon")).toBeVisible();
  }
  await page.getByRole("button", { name: "Show all pairs" }).click();
  await expect(cards).toHaveCount(6);
  expect(await firstPriceSize()).toBe(compactSize);
  expect(await color(1)).toBe(violet);
  await watchlist.click();
  async function expectDetailTone(tone: string) {
    await expect(page.locator(".recharts-line-curve")).toHaveCSS(
      "stroke",
      tone,
    );
    await expect(page.locator("h1 .asset-mark")).toHaveCSS("color", tone);
  }
  await cards.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/coin\/ETHUSDT$/);
  await expectDetailTone(violet);
  await page.reload();
  await expectDetailTone(violet);
  await page.goto("/");
  await watchlist.click();
  await cards.nth(1).getByRole("link").click();
  await expectDetailTone(blue);
  await page.goto("/coin/BTCUSDT?chart=secondary");
  const amber = await page
    .locator(".recharts-line-curve")
    .evaluate((el) => getComputedStyle(el).stroke);
  expect(amber).not.toBe(blue);
  await expectDetailTone(amber);
  await page.goto("/coin/BTCUSDT");
  await expectDetailTone(blue);
  await page.goto("/coin/ETHUSDT");
  await expectDetailTone(violet);
  await expect(page.locator(".candle-fill stop").first()).toHaveCSS(
    "stop-color",
    violet,
  );
});

test("chart style reuses live history and subscriptions across both intervals and windows", async ({
  page,
}) => {
  const reads: string[] = [];
  await page.route("**/api/v3/klines?**", (route) => {
    const interval = new URL(route.request().url()).searchParams.get(
      "interval",
    );
    reads.push(interval ?? "");
    const step = interval === "5m" ? 300000 : 60000;
    return route.fulfill({
      json: Array.from({ length: 120 }, (_, i) => [
        i * step,
        "101.00",
        "102.01",
        "96.09",
        "99.90",
        "1",
        (i + 1) * step - 1,
        "99",
        1,
        "1",
        "99",
        "0",
      ]),
    });
  });
  await page.goto("/coin/BTCUSDT");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const chart = page.getByRole("slider", { name: "Inspect candle prices" });
  const line = page.locator("figure .recharts-line-curve");
  const bars = page.locator(".ohlc-bars > g");
  const sent = commands.get(page);
  if (!sent) throw Error("Missing socket observer");
  for (const interval of ["1m", "5m"]) {
    if (interval === "5m") await button(interval).click();
    await expect(page.getByTestId("summary")).toContainText("120 candles");
    await expect
      .poll(() =>
        sent.some((raw) => {
          const { method, params } = JSON.parse(raw);
          return (
            method === "SUBSCRIBE" &&
            params.includes(`btcusdt@kline_${interval}`)
          );
        }),
      )
      .toBe(true);
    expect(reads).toEqual(interval === "1m" ? ["1m"] : ["1m", "5m"]);
    const before = [...sent];
    for (const count of [24, 120]) {
      await button(
        count === 24 ? "Last 24 candles" : "Full window · 120 candles",
      ).click();
      await button("Candles").click();
      await expect(page.getByRole("tab", { name: "Order Book" })).toHaveCount(
        0,
      );
      await expect(
        page.getByRole("region", { name: "Order book" }),
      ).toHaveCount(0);
      await expect(bars).toHaveCount(count);
      await expect(line).toHaveCount(0);
      await chart.press("End");
      const stamp = interval === "1m" ? "01:59" : "09:55";
      await expect(chart).toHaveAttribute(
        "aria-valuetext",
        `${stamp} UTC · Unconfirmed, Down · USDT, Open 101.00, High 102.01, Low 96.09, Close 99.90`,
      );
      await expect(page.getByRole("tooltip")).toHaveText(
        `${stamp} UTC · UnconfirmedDown · USDT Open 101.00 High 102.01 Low 96.09 Close 99.90`,
      );
      await button("Line").click();
      await expect(line).toBeAttached();
      await expect(bars).toHaveCount(0);
      await expect(page.getByTestId("summary")).toContainText(
        `${count} candles`,
      );
    }
    expect(sent).toEqual(before);
    expect(connections.get(page)).toBe(1);
    expect(reads).toEqual(interval === "1m" ? ["1m"] : ["1m", "5m"]);
  }
});

test("detail leaves missing candles unshaded", async ({ page }) => {
  await page.route("**/api/v3/klines?**", (route) =>
    route.fulfill({
      json: [0, 1, 4, 5].map((i) => [
        i * 60000,
        "97",
        "100",
        "96",
        i % 2 ? "99" : "98",
        "1",
        i * 60000 + 59999,
        "99",
        1,
        "1",
        "99",
        "0",
      ]),
    }),
  );
  await page.goto("/coin/BTCUSDT");
  await expect(page.getByText(/Gap in candle history/)).toBeVisible();
  await expect(page.locator(".candle-fill path")).toHaveAttribute(
    "d",
    /^M[^Z]+ZM[^Z]+Z$/,
  );
  await page.getByRole("button", { name: "Candles", exact: true }).click();
  const cursor = page.getByRole("slider", { name: "Inspect candle prices" });
  await cursor.hover();
  await expect(page.getByRole("tooltip")).toContainText(
    /00:0[14] UTC · Closed/,
  );
  await cursor.press("Home");
  await cursor.press("ArrowRight");
  await cursor.press("ArrowRight");
  await expect(cursor).toHaveAttribute(
    "aria-valuetext",
    /^00:04 UTC · Closed, Up/,
  );
});

test("local curve starts over after reconnect without losing the last known quote", async ({
  page,
}) => {
  await page.route("**/api/v3/klines?**", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto("/?controlled=1");
  const card = page.getByRole("article");
  await expect(card).toContainText("History unavailable");
  await expect(card).toContainText("Binance snapshot");
  await expect.poll(() => controlled.has(page)).toBe(true);
  const socket = controlled.get(page);
  if (!socket) throw Error("No fixture socket");
  socket.tick();
  socket.tick();
  await expect(card).toContainText("History unavailable · 2 session samples");
  await expect(card.getByRole("img")).toBeVisible();
  socket.drop();
  await expect(card).toContainText("Last known price");
  await expect(card).toContainText("101.00");
  await expect(card).toContainText("Binance feed");
  await expect.poll(() => controlled.get(page) !== socket).toBe(true);
  controlled.get(page)?.tick();
  await expect(card).toContainText("History unavailable · 1 session sample");
  await expect(card.getByRole("img")).toHaveCount(0);
  controlled.get(page)?.tick();
  await expect(card).toContainText("History unavailable · 2 session samples");
  await expect(card.getByRole("img")).toBeVisible();
});
test("history gaps fall back to session prices without mixing series", async ({
  page,
}) => {
  await page.route("**/api/v3/klines?**", (route) =>
    route.fulfill({
      json: [0, 120000].map((t) => [
        t,
        "97",
        "100",
        "96",
        "99",
        "1",
        t + 59999,
        "99",
        1,
        "1",
        "99",
        "0",
      ]),
    }),
  );
  await page.goto("/");
  const card = page.getByRole("article");
  await expect(card).toContainText("History unavailable");
  await expect(card.getByRole("img", { name: /observations/ })).toBeVisible();
});
test("connected without valid ticks preserves the snapshot and offers recovery", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/?silent=1");
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
  const retry = page.getByRole("button", { name: "Retry Binance" });
  await expect(retry).toBeHidden();
  // Cross the five-second silence threshold without fabricating a tick.
  await page.clock.fastForward(5100);
  await expect(retry).toBeVisible();
  await expect(page.getByRole("article")).toContainText("99.00");
  await expect(page.getByText("Binance live", { exact: true })).toHaveCount(0);
});
for (const scenario of ["missing", "malformed", "network", "timeout"]) {
  test(`live ${scenario} recovers without a server error`, async ({ page }) => {
    await page.setExtraHTTPHeaders({ "x-live-case": scenario });
    expect((await page.goto("/", { timeout: 10000 }))?.status()).toBe(200);
    await expect(page.getByText(/Binance unavailable/)).toBeVisible();
    await expect(page.getByRole("banner")).toContainText(
      "Live · Binance · Unavailable",
    );
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try demo" })).toBeVisible();
    await page.setExtraHTTPHeaders({});
    await page.getByRole("button", { name: "Retry Binance" }).click();
    await expect(page.getByRole("article")).toContainText("101.00");
  });
}
