import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test, type WebSocketRoute } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const text = (page: Page, value: string) =>
  page.getByText(value, { exact: true });
async function scan(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === "http://127.0.0.1:31725"
      ? route.continue()
      : route.abort(),
  );
});

test("local demo recovers from silence, invalid data and disconnect without sockets", async ({
  page,
}) => {
  const attempts: string[] = [];
  await page.routeWebSocket(/.*/, (ws) => {
    attempts.push(ws.url());
  });
  await page.goto("/");
  await expect(text(page, "Demo")).toBeVisible();
  await expect(text(page, "Local simulator")).toBeVisible();
  await expect(text(page, "Fresh")).toBeVisible();
  await button(page, "Send invalid data").click();
  await expect(page.getByText(/Invalid messages: 1/)).toBeVisible();
  await button(page, "Simulate silence").click();
  await expect(text(page, "No recent updates")).toBeVisible();
  await expect(text(page, "Connected")).toBeVisible();
  await button(page, "Resume feed").click();
  await expect(text(page, "Fresh")).toBeVisible();
  await button(page, "Disconnect").click();
  await expect(text(page, "Disconnected")).toBeVisible();
  await expect(text(page, "No recent updates")).toBeVisible();
  await scan(page);
  await button(page, "Reconnect").click();
  await expect(text(page, "Fresh")).toBeVisible();
  await expect(text(page, "1")).toBeVisible();
  await button(page, "Burst").click();
  await expect(page.getByText(/Accepted items: [1-9],\d{3}/)).toBeVisible();
  await button(page, "Next seed").click();
  await expect(text(page, "Seed 43")).toBeVisible();
  await button(page, "Calm").click();
  await expect(page.getByText(/30 pairs/)).toBeVisible();
  expect(attempts).toEqual([]);
});

test("price card uses observed samples, preserves the last price and respects reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const card = page.getByRole("article", { name: "DEMO14 / USDT" });
  await expect(card).toContainText("Demo · Simulated feed");
  await expect(card).toContainText("Rolling 24h");
  await expect(card.getByRole("img")).toBeVisible({ timeout: 8000 });
  await expect(card).toContainText("60 samples");
  await button(page, "Disconnect").click();
  await expect(card).toContainText("Last known price");
  await expect(card).toContainText(/\d+\.\d{2} USDT/);
  await expect(card.locator("[aria-live]")).toHaveCount(0);
  await button(page, "Reconnect").click();
  await button(page, "Burst").click();
  await expect(card).toContainText("Recent update");
  expect(
    await card.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
  await scan(page);
});

test("intercepted transport confirms, closes and recovers on a new connection", async ({
  page,
}) => {
  const sockets: WebSocketRoute[] = [];
  await page.routeWebSocket(/.*/, (ws) => {
    expect(new URL(ws.url()).searchParams.get("streams")).toBe(
      "!miniTicker@arr",
    );
    sockets.push(ws);
    ws.onMessage((raw) => {
      const request = JSON.parse(raw.toString());
      expect(request.method).toBe("LIST_SUBSCRIPTIONS");
      ws.send(JSON.stringify({ id: request.id, result: ["!miniTicker@arr"] }));
      ws.send(
        JSON.stringify({
          stream: "!miniTicker@arr",
          data: [
            {
              e: "24hrMiniTicker",
              E: Date.now() - 100,
              s: "DEMO1USDT",
              c: "101",
              o: "99",
              l: "98",
              h: "102",
              v: "1",
              q: "101",
            },
          ],
        }),
      );
    });
  });
  await page.setExtraHTTPHeaders({ "x-pulse-transport": "intercepted" });
  await page.goto("/");
  await expect(text(page, "WebSocket test")).toBeVisible();
  await expect(text(page, "Fresh")).toBeVisible();
  expect(sockets).toHaveLength(1);
  await sockets[0].close({ code: 1000, reason: "fixture disconnect" });
  await expect(text(page, "Reconnecting")).toBeVisible();
  await expect(text(page, "No recent updates")).toBeVisible();
  await expect(text(page, "Fresh")).toBeVisible();
  await expect(text(page, "Connected")).toBeVisible();
  expect(sockets).toHaveLength(2);
  await scan(page);
});

test("keyboard, focus, themes and responsive layout", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const icon = page.locator('link[rel~="icon"][type="image/svg+xml"]');
  await expect(icon).toHaveAttribute("href", /^\/icon\.svg(?:\?|$)/);
  const href = await icon.getAttribute("href");
  if (!href) throw new Error("Missing app icon URL");
  const response = await page.request.get(href);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^image\/svg\+xml/);
  await expect(text(page, "Fresh")).toBeVisible();
  for (const name of [
    "Watchlist (0)",
    ...[14, 18, 22, 6, 30, 26].map((n) => `Watchlist DEMO${n} / USDT`),
    "Calm",
    "Burst",
    "Next seed",
    "Disconnect",
    "Simulate silence",
    "Send invalid data",
    "Search pairs",
    "Movement",
    "Refresh rankings",
    "Pair",
    "Price",
    "24h change",
    "Light",
    "Dark",
    "System",
  ]) {
    await page.keyboard.press("Tab");
    const control =
      name === "Search pairs"
        ? page.getByRole("searchbox")
        : name === "Movement"
          ? page.getByRole("combobox")
          : button(page, name);
    await expect(control).toBeFocused();
    await expect(control).toHaveCSS("outline-style", "solid");
    if (name === "Light" || name === "Dark" || name === "System") {
      await page.keyboard.press(name === "Dark" ? "Space" : "Enter");
      await expect(control).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        name.toLowerCase(),
      );
      if (name === "System") continue;
      for (const width of [360, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: info.outputPath(`${name}-${width}.png`),
          fullPage: true,
        });
      }
      await scan(page);
    }
  }
  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await page
    .locator("html")
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).not.toHaveCSS("background-color", dark);
  expect(errors).toEqual([]);
});

test("catalog, keyboard scrolling and stable order under burst", async ({
  page,
}) => {
  await page.goto("/");
  const table = page.getByRole("table");
  await expect(table).toHaveAttribute("aria-rowcount", "31");
  await expect(table.getByRole("rowheader").first()).toHaveText("DEMO1 / USDT");
  await button(page, "Burst").click();
  await expect(table).toHaveAttribute("aria-rowcount", "301");
  const header = button(page, "Pair");
  await header.focus();
  await page.keyboard.press("End");
  await expect(table.getByRole("rowheader").last()).toHaveText(
    "DEMO300 / USDT",
  );
  expect(await table.getByRole("rowheader").count()).toBeLessThan(25);
  await expect(header).toBeFocused();
  const price = button(page, "Price");
  await price.focus();
  await price.press("Enter");
  await expect(table.locator("[aria-sort]")).toHaveAttribute(
    "aria-sort",
    "descending",
  );
  const first = table.locator('tr[aria-rowindex="2"]');
  await expect(first).toContainText(/\d+ USDT/);
  const id = await first.locator("th").innerText();
  const count = page.getByText(/Accepted items:/);
  const before = await count.innerText();
  await expect(count).not.toHaveText(before, { timeout: 6000 });
  await expect(first.locator("th")).toHaveText(id);
  await expect(price).toBeFocused();
  await button(page, "Disconnect").click();
  await expect(first).toContainText("Stale");
  await scan(page);
});
test("screen URL is unique, restorable and shareable", async ({ page }) => {
  await page.goto("/?q=a&q=b&sort=bad&x=1");
  const input = page.getByRole("searchbox");
  await expect(page).toHaveURL(/\/\?x=1$/);
  await input.fill("demo26 / usdt");
  await expect(page.getByRole("rowheader")).toHaveCount(1);
  await expect(page.getByRole("rowheader")).toHaveText("DEMO26 / USDT");
  await button(page, "24h change").click();
  await expect(page).toHaveURL(/sort=change&dir=desc/);
  const select = page.getByRole("combobox");
  await select.selectOption("up");
  await expect(page).toHaveURL(/move=up/);
  await page.goBack();
  await expect(select).toHaveValue("all");
  await page.goForward();
  await expect(select).toHaveValue("up");
  await page.reload();
  await expect(input).toHaveValue("demo26 / usdt");
  await expect(select).toHaveValue("up");
  await input.fill("absent");
  await expect(page.getByText(/No matching markets/)).toBeVisible();
});
test("delayed aggregate corrects an untouched pair without regressing an observed tick", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:10Z"));
  let release = () => {};
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reads = 0;
  await page.route("**/api/snapshot?profile=calm", async (route) => {
    reads++;
    const response = await route.fetch();
    const body = await response.json();
    const rows = JSON.parse(body.text);
    for (const row of rows)
      if (row.symbol === "DEMO14USDT") row.lastPrice = "1";
    await hold;
    await route.fulfill({
      response,
      json: { ...body, text: JSON.stringify(rows) },
    });
  });
  await page.goto("/");
  const silent = page.getByRole("article", { name: "DEMO26 / USDT" });
  const active = page.getByRole("article", { name: "DEMO14 / USDT" });
  await expect(silent).toContainText("120.00");
  await expect(active).toContainText("114.00");
  release();
  await expect(silent).toContainText("125.00");
  await expect(active).toContainText("114.00");
  expect(reads).toBe(1);
});

test("server quote is available before hydration and watchlist survives reload", async ({
  page,
  request,
}) => {
  const response = await request.get("/");
  const html = await response.text();
  expect(html).toContain("DEMO26 / USDT");
  expect(html).toContain("120.00");
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(6);
  await expect(
    page.getByRole("article", { name: "DEMO22 / USDT" }),
  ).toContainText("USDT");
  await button(page, "Watchlist DEMO14 / USDT").click();
  await page.reload();
  await button(page, "Watchlist (1)").click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await button(page, "Watchlist DEMO14 / USDT").click();
  await expect(button(page, "Show all pairs")).toBeFocused();
  await expect(page.getByText(/Your watchlist is empty/)).toBeVisible();
  await page.evaluate(() => localStorage.setItem("pulse:demo:watchlist", "{"));
  await page.reload();
  await expect(button(page, "Watchlist (0)")).toBeVisible();
  expect(errors).toEqual([]);
});
