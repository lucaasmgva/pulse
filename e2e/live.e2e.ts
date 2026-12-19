import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:31726" });
test.beforeEach(async ({ page }) => {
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
    ws.onMessage((raw) => {
      const { id, method } = JSON.parse(String(raw));
      ws.send(
        JSON.stringify({
          id,
          result: method === "LIST_SUBSCRIPTIONS" ? ["!miniTicker@arr"] : null,
        }),
      );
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
      const timer = setInterval(send, 500);
      ws.onClose(() => clearInterval(timer));
    });
  });
});
test("live SSR, refresh, prices, candles and demo isolation", async ({
  page,
}) => {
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
  await page.getByRole("link", { name: /Details BTC/ }).click();
  await expect(page.getByTestId("summary")).toContainText("101.00");
  await expect(page.locator("figure path.recharts-line-curve")).toBeVisible();
  await expect(page.locator("figcaption")).toContainText(
    "Binance closing prices",
  );
  await page.getByRole("button", { name: "Return to demo" }).click();
  await expect(page.getByText("Demo controls")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(6);
  await page.getByRole("button", { name: "Try Binance" }).click();
  const btc = page.getByRole("article", { name: "BTC / USDT" });
  await expect(btc).toContainText("101.00");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByText("Demo controls")).toHaveCount(0);
});
test("connected without valid ticks preserves the snapshot and offers recovery", async ({
  page,
}) => {
  await page.goto("/?silent=1");
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry Binance" })).toBeVisible(
    { timeout: 14000 },
  );
  await expect(page.getByRole("article")).toContainText("99.00");
  await expect(page.getByText("Binance live", { exact: true })).toHaveCount(0);
});
for (const scenario of ["missing", "malformed", "network", "timeout"]) {
  test(`live ${scenario} recovers without a server error`, async ({ page }) => {
    await page.setExtraHTTPHeaders({ "x-live-case": scenario });
    expect((await page.goto("/", { timeout: 10000 }))?.status()).toBe(200);
    await expect(page.getByText(/Binance unavailable/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Return to demo" }),
    ).toBeVisible();
    await page.setExtraHTTPHeaders({});
    await page.getByRole("button", { name: "Retry Binance" }).click();
    await expect(page.getByRole("article")).toContainText("101.00");
  });
}
