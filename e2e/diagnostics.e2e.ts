import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test, type WebSocketRoute } from "@playwright/test";
import { checkSixCards } from "./market-grid";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const text = (page: Page, value: string) =>
  page.getByText(value, { exact: true });
async function openAdvanced(page: Page) {
  const summary = page.getByText("Advanced simulation controls");
  if (await summary.isVisible()) await summary.click();
}
async function scan(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}
async function pauseDemoClock(page: Page) {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:10Z"));
}
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === "http://127.0.0.1:31725"
      ? route.continue()
      : route.abort(),
  );
});

test("Home reports a natural simulation restart after the first minute", async ({
  page,
}) => {
  await pauseDemoClock(page);
  await page.goto("/");
  const footer = page.getByText(/Simulated data only\. Each chart/);
  await expect(footer).toContainText("Snapshot checked");
  await page.clock.runFor(55000);
  await expect(footer).toContainText("Snapshot checked");
  await page.clock.runFor(6000);
  await expect(footer).toContainText("Simulation restarted");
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
  await openAdvanced(page);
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

test("asset colors and candle values remain readable across layouts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await pauseDemoClock(page);
  await page.goto("/");
  await page.locator("#screener").waitFor();
  await page.clock.runFor(5000);
  const cards = page.locator(".market-grid article");
  await expect(cards.locator("polyline")).toHaveCount(6);
  const colors = await cards.evaluateAll((nodes) =>
    nodes.map((node) => {
      const price = node.querySelector("data");
      const mark = node.querySelector(".asset-mark");
      const line = node.querySelector("polyline");
      if (!mark || !line) throw Error("Missing asset mark or sparkline");
      return {
        mark: getComputedStyle(mark).color,
        line: getComputedStyle(line).color,
        digits: price?.textContent?.replaceAll(",", ""),
        value: price?.value,
      };
    }),
  );
  expect(new Set(colors.map((c) => c.mark)).size).toBeGreaterThan(2);
  for (const c of colors) {
    expect(c.mark).toBe(c.line);
    expect(c.digits).toMatch(/\.\d{2,}$/);
    expect(c.digits).toBe(c.value);
  }
  const fills = cards.locator("polygon:visible");
  await expect(fills).toHaveCount(6);
  await expect(fills.nth(1)).toHaveCSS("opacity", "0.55");
  await page.setViewportSize({ width: 1440, height: 926 });
  await expect(fills).toHaveCount(6);
  const gradients = await cards.evaluateAll((nodes) =>
    nodes.map((node) => {
      const gradient = node.querySelector("linearGradient");
      const fill = node.querySelector("polygon");
      const start = gradient?.querySelector("stop");
      if (!gradient?.id || !start || !fill) throw Error("Missing gradient");
      return {
        id: gradient.id,
        fill: fill.getAttribute("fill"),
        opacity: getComputedStyle(fill).opacity,
        start: getComputedStyle(start).stopOpacity,
      };
    }),
  );
  expect(new Set(gradients.map((g) => g.id)).size).toBe(6);
  for (const gradient of gradients) {
    expect(gradient.fill).toBe(`url(#${gradient.id})`);
    expect(gradient.opacity).toBe(gradients[0].opacity);
    expect(gradient.start).toBe(gradients[0].start);
  }
  await expect(page.getByRole("link", { name: "Pulse markets" })).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  const panels = cards.locator('[data-slot="card"]');
  await expect(panels.first()).toHaveCSS(
    "background-color",
    await panels.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  await page.clock.resume();
  await page.setViewportSize({ width: 390, height: 844 });
  await cards.first().getByRole("link").click();
  const plot = page.locator(".recharts-wrapper");
  await expect(plot).toBeVisible();
  await expect(plot.locator(".recharts-line-curve")).toHaveCSS(
    "stroke",
    colors[0].line,
  );
  await expect(plot.locator(".candle-fill path")).toBeVisible();
  expect(
    await plot.evaluate((el) => el.getBoundingClientRect().top + scrollY),
  ).toBeLessThan(700);
  await plot.hover();
  await expect(page.locator(".candle-hint")).toContainText("USDT");
  const values = page
    .getByRole("region", { name: "Latest candle values" })
    .locator("dd");
  expect(
    await values.evaluateAll(
      (nodes) => new Set(nodes.map((n) => getComputedStyle(n).color)).size,
    ),
  ).toBe(4);
});

test("returning before another tick keeps the quote source without keeping its curve", async ({
  page,
}) => {
  await pauseDemoClock(page);
  await page.goto("/");
  await page.locator("#screener").waitFor();
  const card = page.getByRole("article", { name: "DEMO14 / USDT" });
  await expect(card.locator("figcaption")).toHaveText("1 session sample");
  const price = await card.locator(".quote-value").innerText();
  await button(page, "Watchlist (0)").click();
  await expect(card).toHaveCount(0);
  await button(page, "Show all pairs").click();
  await page.clock.runFor(1000);
  await expect(card.locator("figcaption")).toHaveText("Waiting for samples");
  expect(await card.locator(".quote-value").innerText()).toBe(price);
  await expect(card).toContainText("Simulated feed");
  await expect(card).toContainText("Received 1s ago");
  await expect(card.getByRole("img")).toHaveCount(0);
});

test("price card uses observed samples, preserves the last price and respects reduced motion", async ({
  page,
}) => {
  await pauseDemoClock(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const card = page.getByRole("article", { name: "DEMO14 / USDT" });
  await expect(card).toContainText("Demo · Simulated feed");
  const favorite = card.getByRole("button", {
    name: "Watchlist DEMO14 / USDT",
  });
  const link = card.getByRole("link", { name: "Details DEMO14 / USDT" });
  await expect(link).toHaveText("DEMO14 / USDT");
  await expect(link).toHaveAttribute("href", "/coin/DEMO14USDT");
  await expect(card.locator("a button, button a")).toHaveCount(0);
  await favorite.click();
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  await favorite.click();
  await expect(favorite).toHaveAttribute("aria-pressed", "false");
  await expect(card).toContainText("Rolling 24h");
  // Calm seed 42 delivers DEMO14 at 0 and 1,400 ms. Run every intervening tick.
  await expect(card.locator("figcaption")).toHaveText("1 session sample");
  await page.clock.runFor(1600);
  await expect(card.locator("figcaption")).toHaveText("2 session samples");
  await expect(card.getByRole("img")).toBeVisible({ timeout: 8000 });
  const chart = card.getByRole("img");
  const gradient = await chart.locator("linearGradient").getAttribute("id");
  expect(gradient).toBeTruthy();
  await expect(chart.locator("polygon")).toHaveAttribute(
    "fill",
    `url(#${gradient})`,
  );
  await expect(chart).toHaveAccessibleName(/across 2 observations\./);
  await openAdvanced(page);
  await button(page, "Disconnect").click();
  await expect(card).toContainText("Last known price");
  await expect(card).toContainText(/\d+\.\d{2} USDT/);
  await expect(card.locator("[aria-live]")).toHaveCount(0);
  await page.clock.resume();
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

async function openPopulatedDashboard(page: Page) {
  // A fresh feed can precede the second observation needed for a curve.
  await pauseDemoClock(page);
  await page.goto("/");
  await page.locator("#screener").waitFor();
  await page.clock.runFor(8000);
  await expect(page.getByRole("article").getByRole("slider")).toHaveCount(6);
  await page.clock.resume();
}

test("card age follows elapsed whole seconds without another observation", async ({
  page,
}) => {
  await pauseDemoClock(page);
  await page.goto("/");
  const card = page.getByRole("article", { name: "DEMO14 / USDT" });
  await expect(card).toContainText("1 session sample");
  await openAdvanced(page);
  await button(page, "Simulate silence").click();
  const age = card.locator("footer");
  await expect(age).toContainText("Just received");
  await page.clock.runFor(999);
  await expect(age).toContainText("Just received");
  await page.clock.runFor(1);
  await expect(age).toContainText("Received 1s ago");
  await page.clock.runFor(4000);
  await expect(age).toContainText("Last known price · Received 5s ago");
});

test("six cards form two desktop rows in Demo", async ({ page }) => {
  await openPopulatedDashboard(page);
  await checkSixCards(page);
});

test("keyboard focus order and theme activation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openPopulatedDashboard(page);
  const icon = page.locator('link[rel~="icon"][type="image/svg+xml"]');
  await expect(icon).toHaveAttribute("href", /^\/icon\.svg(?:\?|$)/);
  const href = await icon.getAttribute("href");
  if (!href) throw new Error("Missing app icon URL");
  const response = await page.request.get(href);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^image\/svg\+xml/);
  await expect(text(page, "Fresh")).toBeVisible();
  const shortcuts = [
    "Pulse markets",
    "Market overview",
    "Screener",
    "Alerts",
    "Health",
    "Simulator",
  ];
  for (const name of [
    ...shortcuts,
    "Light",
    "Dark",
    "System",
    "Watchlist (0)",
    ...[14, 18, 22, 6, 30, 26].flatMap((n) => [
      `Watchlist DEMO${n} / USDT`,
      `Details DEMO${n} / USDT`,
      `Inspect DEMO${n} / USDT`,
    ]),
    "Search pairs",
    "Movement",
    "Refresh rankings",
    "Pair",
    "Price",
    "24h change",
    ...Array.from({ length: 30 }, (_, i) => [
      `DEMO${i + 1} / USDT`,
      `Favorite DEMO${i + 1} / USDT`,
      `Set alert for DEMO${i + 1}USDT`,
    ]).flat(),
    "Feed metrics",
    "Calm",
    "Burst",
    "Next seed",
    "Advanced simulation controls",
    "Disconnect",
    "Simulate silence",
    "Send invalid data",
    "Prepare 99",
    "Filter markets",
    "Alert pair",
    "Condition",
    "Threshold (USDT)",
    "Create alert",
  ]) {
    await page.keyboard.press("Tab");
    const control = [
      "Alert pair",
      "Condition",
      "Threshold (USDT)",
      "Filter markets",
    ].includes(name)
      ? page.getByRole(
          name === "Threshold (USDT)" || name === "Filter markets"
            ? "textbox"
            : "combobox",
          {
            name,
            exact: true,
          },
        )
      : name.startsWith("Inspect ")
        ? page.getByRole("slider", { name, exact: true })
        : shortcuts.includes(name) ||
            name.startsWith("DEMO") ||
            name.startsWith("Details ")
          ? page.getByRole("link", { name, exact: true })
          : name === "Search pairs"
            ? page.getByRole("searchbox")
            : name === "Movement"
              ? page.getByRole("combobox", { name: "Movement" })
              : name === "Advanced simulation controls"
                ? page.getByText(name)
                : button(page, name);
    // Keep strict role/name resolution and sample both properties on the same node.
    await expect
      .poll(
        () =>
          control.evaluate((element) => ({
            focused: document.activeElement === element && document.hasFocus(),
            outline: getComputedStyle(element).outlineStyle,
          })),
        { message: `Keyboard focus on ${name}` },
      )
      .toEqual({ focused: true, outline: "solid" });
    if (name === "Light" || name === "Dark" || name === "System") {
      await page.keyboard.press(name === "Dark" ? "Space" : "Enter");
      await expect(control).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        name.toLowerCase(),
      );
    }
    if (name === "Advanced simulation controls") {
      await page.keyboard.press("Enter");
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

test("responsive layout and axe in both themes", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(text(page, "Fresh")).toBeVisible();
  for (const name of ["Light", "Dark"]) {
    const theme = button(page, name);
    await theme.press(name === "Dark" ? "Space" : "Enter");
    await expect(theme).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      name.toLowerCase(),
    );
    for (const width of [360, 768, 1280]) {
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
  expect(errors).toEqual([]);
});

test.describe("Catalog watchlist", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 800 } });
  test("saves outside highlights, pages, restores Burst and recovers focus", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("table")).toBeVisible();
    for (let n = 1; n <= 6; n++)
      await button(page, `Favorite DEMO${n} / USDT`).tap();
    await button(page, "Burst").tap();
    await expect(page.getByRole("table")).toHaveAttribute(
      "aria-rowcount",
      "301",
    );
    await page.getByRole("searchbox").fill("DEMO300USDT");
    await page
      .getByRole("link", { name: "DEMO300 / USDT", exact: true })
      .click();
    const last = button(page, "Watchlist DEMO300 / USDT");
    await last.press("Space");
    await expect(last).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(button(page, "Watchlist (7)")).toBeVisible();
    await page.reload();
    await button(page, "Watchlist (7)").tap();
    await expect(page.getByRole("article")).toHaveCount(6);
    for (const theme of ["Dark", "Light"]) {
      await button(page, theme).press("Enter");
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        theme.toLowerCase(),
      );
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await button(page, "Next page").press("Enter");
        await expect(text(page, "Currently unavailable")).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await button(page, "Previous page").press("Enter");
        await expect(page.getByRole("article")).toHaveCount(6);
      }
    }
    await page.setViewportSize({ width: 360, height: 800 });
    await button(page, "Next page").tap();
    await expect(text(page, "Currently unavailable")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
    await button(page, "Burst").tap();
    await expect(last).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("article")).toHaveCount(1);
    await scan(page);
    await last.press("Enter");
    await expect(button(page, "Show all pairs")).toBeFocused();
    await expect(page.getByRole("article")).toHaveCount(6);
    await button(page, "Show all pairs").press("Enter");
    await expect(button(page, "Watchlist (6)")).toBeVisible();
  });
  test("quota failure keeps a shared in-memory choice across routes", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === "pulse:demo:watchlist")
          throw new DOMException("Full", "QuotaExceededError");
        save.call(this, key, value);
      };
    });
    await page.goto("/");
    await button(page, "Favorite DEMO1 / USDT").tap();
    await expect(page.getByText(/Saved pairs could not/)).toBeVisible();
    await page.getByRole("link", { name: "DEMO1 / USDT", exact: true }).click();
    const choice = button(page, "Watchlist DEMO1 / USDT");
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await choice.tap();
    await page.goBack();
    await expect(button(page, "Favorite DEMO1 / USDT")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

test.describe("Market shortcuts", () => {
  test("card padding opens details but the chart and star stay independent", async ({
    page,
  }) => {
    await openPopulatedDashboard(page);
    const card = page.getByRole("article").nth(1);
    const home = page.url();
    const slider = card.getByRole("slider");
    await slider.click();
    await expect(page.getByRole("tooltip")).toContainText("USDT");
    await card.locator("figcaption").tap();
    const star = card.getByRole("button");
    await star.tap();
    await expect(star).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(home);
    const link = card.getByRole("link");
    const target = await link.evaluate((a) => a.getAttribute("href"));
    if (!target) throw Error("Missing detail link");
    await button(page, "Watchlist (1)").tap();
    const saved = page.getByRole("article");
    await expect(saved.getByRole("link")).toHaveAttribute("href", target);
    await saved.tap({ position: { x: 10, y: 10 } });
    await expect(page).toHaveURL(target);
  });

  test("chart inspection on featured, compact and watchlist cards", async ({
    page,
  }) => {
    await openPopulatedDashboard(page);
    const overview = page.getByRole("link", { name: "Market overview" });
    const cards = page.getByRole("article");
    const tip = page.getByRole("tooltip");
    await openAdvanced(page);
    await button(page, "Disconnect").click();
    for (const [i, width] of [320, 360, 768, 1280, 1536].entries()) {
      await page.setViewportSize({ width, height: 800 });
      await button(page, ["Dark", "Light", "System"][i % 3]).click();
      await overview.tap();
      await expect(page.locator("#overview")).toBeInViewport();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      const card = cards.nth(i % 2);
      const slider = card.getByRole("slider");
      // Establish mouse inspection after touch navigation before moving to the edge.
      await slider.hover();
      await expect(card.getByRole("tooltip")).toBeVisible();
      await slider.hover({ position: { x: 1, y: 12 } });
      await expect(slider).toHaveAttribute("aria-valuenow", "1");
      await expect(tip).toContainText("USDT");
      await slider.press("ArrowRight");
      await expect(slider).toHaveAttribute("aria-valuenow", "2");
      await slider.press("End");
      await expect
        .poll(() =>
          slider.evaluate(
            (el) =>
              el.getAttribute("aria-valuemax") ===
              el.getAttribute("aria-valuenow"),
          ),
        )
        .toBe(true);
      expect(
        await tip.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth;
        }),
      ).toBe(true);
      await slider.press("Escape");
      await expect(tip).toHaveCount(0);
    }
    await button(page, "Watchlist DEMO14 / USDT").click();
    await button(page, "Watchlist (1)").click();
    await cards.getByRole("slider").tap();
    await expect(tip).toContainText("USDT");
    await overview.tap();
    await expect(tip).toHaveCount(0);
    await expect(button(page, "Show all pairs")).toBeVisible();
  });
  test.use({ hasTouch: true, viewport: { width: 360, height: 800 } });
  test("touch and keyboard reach existing targets without resetting the market", async ({
    page,
  }) => {
    await page.goto("/?q=demo14");
    const header = page.getByRole("banner");
    const jump = (name: string) =>
      header.getByRole("link", { name, exact: true });
    await expect(header).toContainText("Demo · Connected");
    await jump("Simulator").tap();
    await expect(page.locator("#controls")).toBeInViewport();
    await button(page, "Next seed").tap();
    await openAdvanced(page);
    await button(page, "Disconnect").tap();
    await expect(header).toContainText("Demo · Disconnected");
    await jump("Health").tap();
    await expect(page.locator("#health")).toBeInViewport();
    const metrics = button(page, "Feed metrics");
    await metrics.tap();
    await expect(page.locator("#feed-metrics")).toBeHidden();
    await expect(header).toContainText("Demo · Disconnected");
    await metrics.tap();
    await expect(page.locator("#feed-metrics")).toBeVisible();
    await button(page, "Reconnect").tap();
    await jump("Alerts").tap();
    await expect(page.locator("#alerts-title")).toBeInViewport();
    await jump("Screener").press("Enter");
    await expect(page.locator("#screener")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("searchbox")).toBeFocused();
    await expect(page.getByRole("searchbox")).toHaveValue("demo14");
    await page.goBack();
    await expect(page).toHaveURL(/q=demo14#alerts-title$/);
    await expect(jump("Alerts")).toHaveAttribute("aria-current", "location");
    await page.goForward();
    await expect(page).toHaveURL(/q=demo14#screener$/);
    await expect(jump("Screener")).toHaveAttribute("aria-current", "location");
    await jump("Pulse markets").tap();
    // Scrolling the brand into view can expose the heading before navigation.
    await expect(page).toHaveURL(/#overview$/);
    await expect(jump("Market overview")).toHaveAttribute(
      "aria-current",
      "location",
    );
    await expect(page.locator("#overview")).toBeInViewport();
    await expect(text(page, "Seed 43")).toBeVisible();
    const dark = button(page, "Dark");
    await dark.tap();
    await expect(dark).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const stored = await page.evaluate(() =>
      document.cookie.split(/;\s*/).includes("pulse-theme=dark"),
    );
    // Report both cookie views and the server result even if one view fails.
    const checkCookie = expect.configure({ soft: true });
    checkCookie(stored, "Dark cookie visible in the document").toBe(true);
    await checkCookie
      .poll(
        async () =>
          (await page.context().cookies()).find((c) => c.name === "pulse-theme")
            ?.value,
        { message: "Dark cookie visible in the browser context" },
      )
      .toBe("dark");
    const response = await page.reload();
    expect(await response?.text()).toMatch(/<html\b[^>]*\bdata-theme="dark"/);
    await expect(dark).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: "Details DEMO14 / USDT" }).tap();
    await expect(page.getByTestId("summary")).toBeVisible();
    await expect(jump("Screener")).toHaveCount(0);
    await expect(
      header.getByRole("navigation", { name: "Market shortcuts" }),
    ).toHaveCSS("bottom", "0px");
    const chart = page.getByRole("slider", { name: "Inspect candle prices" });
    await chart.tap();
    await expect(page.getByRole("tooltip")).toContainText("UTC");
    await chart.press("Home");
    await expect(chart).toHaveAttribute("aria-valuenow", "1");
    await chart.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await jump("Market overview").tap();
    await expect(page).toHaveURL(/q=demo14#overview$/);
    await expect(page.locator("#overview")).toBeInViewport();
    await expect(page.getByRole("table")).toBeVisible();
  });
});

test("theme survives a silent Cookie Store write and warns if cookies are blocked", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "cookieStore", {
      value: { set: async () => undefined },
    });
  });
  await page.goto("/");
  await expect(page.getByRole("table")).toBeVisible();
  const warning = page.getByText(/could not save this choice/);
  await button(page, "Light").click();
  await expect(button(page, "Light")).toHaveAttribute("aria-pressed", "true");
  await expect(warning).toHaveCount(0);
  const response = await page.reload();
  expect(await response?.text()).toMatch(/<html\b[^>]*\bdata-theme="light"/);
  await expect(page.getByRole("table")).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "cookie", {
      get: () => "pulse-theme=light",
      set: () => undefined,
    });
  });
  await button(page, "Dark").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(warning).toBeVisible();
  await page.reload();
  await expect(button(page, "Light")).toHaveAttribute("aria-pressed", "true");
});

test.describe("Candle inspection", () => {
  test("demo order book preserves 5m candles, focus and history across layouts", async ({
    page,
  }) => {
    await pauseDemoClock(page);
    const reads: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname === "/api/klines")
        reads.push(url.searchParams.get("interval") ?? "");
    });
    await page.goto("/coin/DEMO14USDT");
    const chart = page.getByRole("tab", { name: "Chart" });
    const offers = page.getByRole("tab", { name: "Order Book" });
    const book = page.getByRole("region", { name: "Order book" });
    const bars = page.locator(".ohlc-bars > g");
    await page.getByTestId("summary").waitFor();
    await page.clock.runFor(500);
    await expect(chart).toHaveAttribute("aria-selected", "true");
    const history = page.waitForResponse(
      (r) =>
        r.url().includes("/api/klines?") && r.url().includes("interval=5m"),
    );
    await button(page, "5m").click();
    await history;
    await page.clock.runFor(500);
    await button(page, "Candles").click();
    await button(page, "Last 24 candles").click();
    await expect(bars).toHaveCount(24);
    const top = await chart.evaluate(
      (el) => el.getBoundingClientRect().top + scrollY,
    );
    await chart.press("ArrowRight");
    await expect(offers).toBeFocused();
    await expect
      .poll(async () => {
        await page.clock.runFor(100);
        return book.getByRole("table").count();
      })
      .toBe(2);
    await expect(book.getByRole("table")).toHaveCount(2);
    await expect(book).toContainText("DEMO14USDT");
    await expect(page.getByTestId("summary")).toHaveCount(0);
    await expect(bars).toHaveCount(0);
    await expect(button(page, "Candles")).toHaveCount(0);
    expect(
      await chart.evaluate((el) => el.getBoundingClientRect().top + scrollY),
    ).toBeCloseTo(top, 0);
    const old = await book.getByRole("table").first().innerText();
    await page.clock.runFor(2200);
    await expect(book.getByRole("table").first()).not.toHaveText(old);
    await offers.press("Home");
    await expect(chart).toBeFocused();
    await chart.press("End");
    await page.setViewportSize({ width: 1440, height: 926 });
    await expect(offers).toHaveCount(0);
    await expect(book.locator("..")).toBeFocused();
    await page.clock.runFor(500);
    await expect(bars).toHaveCount(24);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(offers).toHaveAttribute("aria-selected", "true");
    await offers.press("ArrowLeft");
    await page.clock.runFor(500);
    await expect(chart).toBeFocused();
    await expect(button(page, "5m")).toHaveAttribute("aria-pressed", "true");
    await expect(bars).toHaveCount(24);
    await button(page, "Full window · 120 candles").click();
    await offers.tap();
    await chart.tap();
    await page.clock.runFor(500);
    await expect(bars).toHaveCount(120);
    expect(reads).toEqual(["1m", "5m"]);
    await offers.tap();
    // Cross the query stale time without jumping over feed heartbeats.
    await page.clock.runFor(31000);
    expect(reads).toEqual(["1m", "5m"]);
    const refresh = page.waitForResponse(
      (r) =>
        r.url().includes("/api/klines?") && r.url().includes("interval=5m"),
    );
    await chart.tap();
    expect((await refresh).status()).toBe(200);
    await page.clock.runFor(500);
    await expect(bars).toHaveCount(120);
    expect(reads).toEqual(["1m", "5m", "5m"]);
  });
  test.use({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  test("narrow first entry, touch, resize and explicit full window", async ({
    page,
  }) => {
    // Keep Calm's 300 ms interruption policy independent of browser load.
    await pauseDemoClock(page);
    const reads: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/klines?")) reads.push(request.url());
    });
    await page.goto("/coin/DEMO14USDT");
    await page.getByTestId("summary").waitFor();
    await page.clock.runFor(1000);
    const chart = page.getByRole("slider", { name: "Inspect candle prices" });
    const bars = page.locator(".ohlc-bars > g");
    await expect(chart).toBeVisible();
    await expect(button(page, "Line")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("summary")).toContainText("120 candles");
    await button(page, "Candles").tap();
    await page.clock.runFor(500);
    await expect(bars).toHaveCount(24);
    await chart.tap();
    await expect(page.getByRole("tooltip")).toContainText("High");
    await chart.press("End");
    await expect(chart).toHaveAttribute("aria-valuetext", /UTC · Open, .*USDT/);
    await chart.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await expect(chart).toBeFocused();
    await page.setViewportSize({ width: 1440, height: 926 });
    await expect(bars).toHaveCount(24);
    await button(page, "Full window · 120 candles").click();
    await button(page, "Line").click();
    // Measure the first narrow layout, before the tab observer can catch up.
    await expect(
      page.getByRole("region", { name: "Market detail" }),
    ).toHaveAttribute("data-wide", "true");
    await page.evaluate(() => {
      const measure = () => {
        if (innerWidth !== 360) return;
        window.removeEventListener("resize", measure);
        document.documentElement.dataset.resizeWidth = String(
          document.documentElement.scrollWidth,
        );
      };
      window.addEventListener("resize", measure);
    });
    await page.setViewportSize({ width: 360, height: 800 });
    await button(page, "Candles").press("Enter");
    await expect(button(page, "Candles")).toBeFocused();
    await expect(bars).toHaveCount(120);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(page.locator("html")).toHaveAttribute(
      "data-resize-width",
      "360",
    );
    await expect(page.getByRole("tab", { name: "Chart" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(chart).toBeVisible();
    await page.clock.runFor(1000);
    expect(reads).toHaveLength(1);
    await page.clock.resume();
    await chart.press("End");
    await expect(page.getByRole("tooltip")).toContainText("USDT");
    await scan(page);
    await button(page, "Hide chart").click();
    await expect(
      page
        .getByRole("region", { name: "Latest candle values" })
        .getByRole("definition"),
    ).toHaveCount(4);
    await expect(page.getByTestId("summary")).toContainText("120 candles");
  });

  test("explicit 120 before first entry and UTC selection survive a rolling window", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/coin/DEMO14USDT");
    await expect(page.getByTestId("summary")).toContainText("120 candles");
    await button(page, "Full window · 120 candles").click();
    await button(page, "Candles").click();
    await expect(page.locator(".ohlc-bars > g")).toHaveCount(120);
    const chart = page.getByRole("slider", { name: "Inspect candle prices" });
    await chart.press("End");
    await chart.press("ArrowLeft");
    const selected = await chart.getAttribute("aria-valuetext");
    await expect(chart).toHaveAttribute("aria-valuenow", "119");
    await chart.dispatchEvent("pointermove", {
      pointerType: "mouse",
      movementX: 0,
      movementY: 0,
    });
    await expect(chart).toHaveAttribute("aria-valuenow", "119");
    await page.clock.fastForward(60000);
    await expect(chart).toHaveAttribute("aria-valuenow", "118");
    await expect(chart).toBeFocused();
    expect(await chart.getAttribute("aria-valuetext")).toBe(selected);
  });
});

test("detail shares the active feed, streams closes and preserves keyboard access", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    if (
      m.type() === "warning" &&
      m.text().includes("of chart should be greater than 0")
    ) {
      errors.push(m.text());
    }
  });
  page.on("websocket", (socket) => errors.push(socket.url()));
  const home = await page.goto("/");
  expect(home?.headers()["content-security-policy"]).toContain("'nonce-");
  const markets = page.getByRole("table");
  await expect(markets).toHaveAttribute("aria-rowcount", "31");
  await button(page, "Burst").click();
  await expect(markets).toHaveAttribute("aria-rowcount", "301");
  await button(page, "Next seed").click();
  await expect(text(page, "Seed 43")).toBeVisible();
  await expect(button(page, "Burst")).toHaveAttribute("aria-pressed", "true");
  await expect(markets).toHaveAttribute("aria-rowcount", "301");
  await page.getByRole("link", { name: "Details DEMO14 / USDT" }).click();
  await expect(page).toHaveTitle(/DEMO14/);
  await expect(text(page, "Seed 43")).toBeVisible();
  const summary = page.getByTestId("summary");
  await expect(summary).toContainText("120 candles");
  await expect(
    page.locator("figure svg path.recharts-line-curve"),
  ).toBeVisible();
  await button(page, "Hide chart").press("Enter");
  await expect(page.locator("figure")).toHaveCount(0);
  await expect(button(page, "Show chart")).toBeFocused();
  await button(page, "Show chart").press("Enter");
  await expect(page.locator("figure path.recharts-line-curve")).toBeVisible();
  await expect(button(page, "Hide chart")).toBeFocused();
  await button(page, "Last 24 candles").click();
  await expect(summary).toContainText("24 candles");
  await expect(button(page, "Last 24 candles")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page
      .getByRole("region", { name: "Latest candle values" })
      .getByRole("definition"),
  ).toHaveCount(4);
  await button(page, "Full window · 120 candles").click();
  await expect(summary).toContainText("120 candles");
  await button(page, "Last 24 candles").click();
  await button(page, "5m").click();
  await expect(page.getByText(/Simulated candles · 5m/)).toBeVisible();
  await expect(summary).toContainText("120 candles");
  await expect(page.locator("figure path.recharts-line-curve")).toBeVisible();
  const old = await summary.innerText();
  await expect(summary).not.toHaveText(old, { timeout: 6000 });
  await openAdvanced(page);
  await button(page, "Disconnect").click();
  await expect(page.getByText(/5m · No recent updates/)).toBeVisible();
  await button(page, "Reconnect").click();
  await expect(page.getByText(/5m · Streaming/)).toBeVisible();
  await expect(button(page, "Hide chart")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("figure svg")).toBeVisible();
  await scan(page);
  await page.goBack();
  await expect(page.getByRole("table")).toHaveAttribute("aria-rowcount", "301");
  await expect(button(page, "Burst")).toHaveAttribute("aria-pressed", "true");
  await expect(text(page, "Seed 43")).toBeVisible();
  await page.getByRole("table").getByRole("link").first().click();
  await expect(page).toHaveURL(/coin\/DEMO1USDT/);
  await expect(summary).toContainText("USDT");
  expect(errors).toEqual([]);
});
test("demo book clears on disconnect, navigation and pair changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const book = page.getByRole("region", { name: "Order book" });
  for (const n of [14, 18, 14]) {
    const link = page
      .getByRole("link", { name: `Details DEMO${n} / USDT` })
      .first();
    await link.click();
    await expect(book).toContainText(`DEMO${n}USDT`);
    await expect(book.getByRole("table")).toHaveCount(2);
    if (n === 18) {
      await openAdvanced(page);
      await button(page, "Disconnect").click();
      await expect(book.getByRole("status")).toHaveText("Disconnected");
      await expect(book.getByRole("table")).toHaveCount(0);
      await button(page, "Reconnect").click();
      await expect(book.getByRole("table")).toHaveCount(2);
      await button(page, "Candles").click();
      await scan(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("tab", { name: "Order Book" }).click();
      await expect(book.getByRole("table")).toHaveCount(2);
      await scan(page);
      await page.setViewportSize({ width: 1280, height: 900 });
    }
    await page.goBack();
    await expect(link).toBeVisible();
    await expect(book).toHaveCount(0);
  }
});
test("server metadata, OG, CSP and invalid pair", async ({ page, request }) => {
  const response = await page.goto("/coin/DEMO300USDT");
  expect(response?.headers()["content-security-policy"]).toContain(
    "object-src 'none'",
  );
  await expect(page.getByText(/Switch to Burst/)).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /DEMO300USDT\/opengraph-image/,
  );
  const image = await request.get("/coin/DEMO300USDT/opengraph-image");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");
  await page.goto("/coin/INVALID");
  await expect(
    page.getByRole("heading", { name: "Demo market not found" }),
  ).toBeVisible();
});
test("mobile chart stays in place through history loading and feed silence", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await pauseDemoClock(page);
  const gate = Promise.withResolvers<void>();
  await page.route("http://127.0.0.1:31725/api/klines?*", async (route) => {
    await gate.promise;
    await route.continue();
  });
  const plot = page.locator(".recharts-wrapper");
  const top = () =>
    plot.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const loading = text(page, "Loading history…");
  const banner = page.getByRole("banner");
  let pendingTop: number;
  try {
    await page.goto("/coin/DEMO14USDT");
    await expect(loading).toBeVisible();
    await expect(plot).toBeVisible();
    await expect(banner).not.toContainText("No recent updates");
    pendingTop = await top();
    expect(pendingTop).toBeLessThan(700);
  } finally {
    gate.resolve();
  }
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return page.getByTestId("summary").textContent();
    })
    .toContain("120 candles");
  await expect(loading).toBeHidden();
  const visibleHeight = await plot.evaluate((wrapper) => {
    const svg = wrapper.querySelector("svg");
    const clip = svg?.querySelector("clipPath rect");
    const dock = document.querySelector(".market-links");
    if (!svg || !clip || !dock) throw Error("Missing plot or navigation");
    const y = svg.getBoundingClientRect().top + Number(clip.getAttribute("y"));
    let top = Math.max(y, 0);
    let bottom = Math.min(
      innerHeight,
      dock.getBoundingClientRect().top,
      y + Number(clip.getAttribute("height")),
    );
    for (let el: Element | null = wrapper; el; el = el.parentElement) {
      if (getComputedStyle(el).overflowY === "visible") continue;
      const bounds = el.getBoundingClientRect();
      top = Math.max(top, bounds.top);
      bottom = Math.min(bottom, bounds.bottom);
    }
    return bottom - top;
  });
  expect(visibleHeight).toBeGreaterThanOrEqual(160);
  await expect(banner).toContainText("Demo · Connected");
  await expect(banner).not.toContainText("No recent updates");
  expect(await top()).toBe(pendingTop);
  await openAdvanced(page);
  await button(page, "Simulate silence").click();
  // Exceed the 3 s silence limit and allow the next 200 ms health sample.
  await page.clock.runFor(3000 + 2 * 200);
  await expect(banner).toContainText("No recent updates");
  await expect(plot).toBeVisible();
  expect(await top()).toBe(pendingTop);
});
test("late history, failure and interval recovery", async ({ page }) => {
  await pauseDemoClock(page);
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const matches = (interval: string) => (url: URL) =>
    url.origin === "http://127.0.0.1:31725" &&
    url.pathname === "/api/klines" &&
    url.searchParams.get("symbol") === "DEMO14USDT" &&
    url.searchParams.get("interval") === interval;
  const one = matches("1m");
  const five = matches("5m");
  await page.route(one, async (route) => {
    await gate;
    await route.continue();
  });
  let fiveMinuteReads = 0;
  await page.route(five, async (route) => {
    if (++fiveMinuteReads === 1) {
      await route.fulfill({ status: 429 });
      return;
    }
    await route.continue();
  });
  const pending = page.waitForRequest((r) => one(new URL(r.url())));
  await page.goto("/coin/DEMO14USDT");
  await pending;
  const summary = page.getByTestId("summary");
  await expect(summary).toContainText("Open candle close");
  const failed = page.waitForResponse((r) => five(new URL(r.url())));
  await button(page, "5m").click();
  release();
  expect((await failed).status()).toBe(429);
  // Flush query notifications without jumping across the feed's silence limit.
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return button(page, "Retry history").isVisible();
    })
    .toBe(true);
  await expect(button(page, "Retry history")).toBeVisible();
  expect(fiveMinuteReads).toBe(1);
  const recovered = page.waitForResponse((r) => five(new URL(r.url())));
  await button(page, "Retry history").click();
  expect((await recovered).status()).toBe(200);
  expect(fiveMinuteReads).toBe(2);
  await page.clock.resume();
  await expect(summary).toContainText("120 candles");
  await expect(page.getByText(/Simulated candles · 5m/)).toBeVisible();
  await button(page, "1m").click();
  await expect(summary).toContainText("120 candles");
});
for (const profile of ["Calm", "Burst"]) {
  test(`search restores ${profile} results and keyboard navigation after detail`, async ({
    page,
  }) => {
    await page.goto("/?q=demo2");
    const input = page.getByRole("searchbox");
    const table = page.getByRole("table");
    if (profile === "Burst") {
      const burst = button(page, "Burst");
      await expect(burst).toBeEnabled();
      await burst.press("Enter");
      await expect(burst).toHaveAttribute("aria-pressed", "true");
    }
    await expect(table).toHaveAttribute(
      "aria-rowcount",
      profile === "Burst" ? "112" : "12",
    );
    const link = table.getByRole("link", { name: "DEMO2 / USDT", exact: true });
    await expect(link).toBeVisible();
    await link.press("Enter");
    await expect(
      page.getByRole("region", { name: "Market detail" }),
    ).toBeVisible();
    await page.goBack();
    await expect(input).toHaveValue("demo2");
    await expect(button(page, profile)).toHaveAttribute("aria-pressed", "true");
    await expect(link).toBeVisible();
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
    await input.fill("missing");
    await expect(page.getByText(/No matching markets/)).toBeVisible();
    await input.clear();
    await expect(table).toHaveAttribute(
      "aria-rowcount",
      profile === "Burst" ? "301" : "31",
    );
    await expect(input).toBeFocused();
    await expect(page).not.toHaveURL(/[?&]q=/);
  });
}
test("keyboard restores relevance across themes and viewport sizes", async ({
  page,
}) => {
  await page.goto("/?q=demo2");
  await expect(page.getByRole("table")).toBeVisible();
  for (const theme of ["Light", "Dark"]) {
    await button(page, theme).press("Enter");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      theme.toLowerCase(),
    );
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await button(page, "Pair").press("Enter");
      const reset = button(page, "Use relevance");
      await expect(reset).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (width === 360) await scan(page);
      await reset.press("Enter");
      await expect(page.getByRole("searchbox")).toBeFocused();
      await expect(page.getByText(/Best matches first/)).toBeVisible();
    }
  }
});
test("recycling a focused row returns focus to the sticky pair header", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("table")).toHaveAttribute("aria-rowcount", "31");
  await button(page, "Burst").click();
  await expect(button(page, "Burst")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("table")).toHaveAttribute("aria-rowcount", "301");
  await button(page, "Favorite DEMO1 / USDT").focus();
  await page
    .getByRole("region", { name: "Scrollable markets" })
    .evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  await expect(button(page, "Pair")).toBeFocused();
  await expect(button(page, "Favorite DEMO300 / USDT")).toBeVisible();
  await page.getByRole("searchbox").fill("demo2");
  await expect(
    page
      .getByRole("table")
      .getByRole("link", { name: "DEMO2 / USDT", exact: true }),
  ).toBeInViewport();
});
test("ranking time follows captures, not typing or ticks; keyboard scroll stays in the table", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await button(page, "Burst").click();
  const table = page.getByRole("table");
  await expect(table).toHaveAttribute("aria-rowcount", "301");
  const clock = page.locator("#ranking-time time");
  await expect(clock).toHaveText(/^\d\d:\d\d:\d\d UTC$/);
  const stamp = await clock.getAttribute("datetime");
  if (!stamp) throw Error("Missing ranking time");
  const view = page.getByRole("region", { name: "Scrollable markets" });
  const hint = page.getByText(/Scroll for more columns/);
  await expect(hint).toBeVisible();
  expect(await view.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  );
  const input = page.getByRole("searchbox");
  await input.fill("demo2");
  await expect(table).toHaveAttribute("aria-rowcount", "112");
  const header = button(page, "Pair");
  await header.focus();
  for (const key of [
    "ArrowDown",
    "PageDown",
    "ArrowUp",
    "PageUp",
    "End",
    "Home",
  ]) {
    const previous = await view.evaluate((el) => el.scrollTop);
    await header.press(key);
    const top = await view.evaluate((el) => el.scrollTop);
    if (["ArrowDown", "PageDown", "End"].includes(key))
      expect(top).toBeGreaterThan(previous);
    else expect(top).toBeLessThan(previous);
    await expect(header).toBeFocused();
  }
  await expect(clock).toHaveAttribute("datetime", stamp);
  await button(page, "Refresh rankings").click();
  await expect(clock).not.toHaveAttribute("datetime", stamp);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(hint).toBeHidden();
  await expect(table.locator('tr[aria-rowindex="2"]')).toContainText(
    "DEMO2 / USDT",
  );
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
  const clock = page.locator("#ranking-time time");
  const fixedAt = await clock.getAttribute("datetime");
  const count = page.getByText(/Accepted items:/);
  const before = await count.innerText();
  await expect(count).not.toHaveText(before, { timeout: 6000 });
  expect(await clock.getAttribute("datetime")).toBe(fixedAt);
  await expect(first.locator("th")).toHaveText(id);
  await expect(price).toBeFocused();
  await openAdvanced(page);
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
  const select = page.getByRole("combobox", { name: "Movement" });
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
  await pauseDemoClock(page);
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

test("axe scans all routes and states without violations", async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Home
  await page.goto("/");
  await expect(page.getByRole("table")).toBeVisible();
  await scan(page);
  // Detail with the automatic chart, then with the chart hidden
  await page.goto("/coin/DEMO14USDT");
  await page.waitForSelector("[data-testid=summary]");
  await page.waitForSelector("figure path.recharts-line-curve");
  await scan(page);
  await button(page, "Hide chart").click();
  await expect(page.locator("figure")).toHaveCount(0);
  await scan(page);
  // Not found
  await page.goto("/coin/INVALID");
  await page.waitForSelector("h1");
  await scan(page);
  expect(errors).toEqual([]);
});

test("mobile demo keeps the second card in place across hydration", async ({
  browser,
  page,
  baseURL,
}) => {
  const viewport = { width: 360, height: 800 };
  const server = await browser.newPage({
    baseURL,
    viewport,
    javaScriptEnabled: false,
  });
  try {
    await server.goto("/");
    await expect
      .poll(() => server.evaluate(() => document.fonts.status))
      .toBe("loaded");
    const before = await server.locator("article").nth(1).boundingBox();
    if (!before) throw Error("Missing server card");
    await page.setViewportSize(viewport);
    await openPopulatedDashboard(page);
    await expect(
      page.locator("article").first().locator("polyline"),
    ).toBeAttached();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const after = await page.locator("article").nth(1).boundingBox();
    if (!after) throw Error("Missing hydrated card");
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(2);
  } finally {
    await server.close();
  }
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
  const favorite = button(page, "Watchlist DEMO14 / USDT");
  await favorite.click();
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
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
