import { expect, test } from "@playwright/test";

test("wide demo detail reserves the book column on its first frame", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    function inspect() {
      const detail = document.querySelector('[aria-label="Market detail"]');
      if (!detail) return requestAnimationFrame(inspect);
      Reflect.set(window, "firstDetail", {
        wide: detail.getAttribute("data-wide"),
        tabs: !!detail.querySelector('[role="tablist"]'),
      });
    }
    requestAnimationFrame(inspect);
  });
  await page.goto("/coin/DEMO14USDT");
  await page.getByRole("region", { name: "Order book" }).waitFor();
  expect(await page.evaluate(() => Reflect.get(window, "firstDetail"))).toEqual(
    {
      wide: "true",
      tabs: false,
    },
  );
});

for (const live of [false, true]) {
  for (const detail of [false, true]) {
    test(`paint live=${live} detail=${detail}`, async ({ page }) => {
      const base = `http://127.0.0.1:${live ? 31726 : 31725}`;
      const symbol = live ? "BTCUSDT" : "DEMO14USDT";
      const calls: string[] = [];
      let resume = () => {};
      const ready = new Promise<void>((resolve) => {
        resume = resolve;
      });
      await page.routeWebSocket(/.*/, (ws) => {
        calls.push("socket");
        ws.onMessage((raw) => {
          const { method, id } = JSON.parse(String(raw));
          ws.send(
            JSON.stringify({
              id,
              result:
                method === "LIST_SUBSCRIPTIONS" ? ["!miniTicker@arr"] : null,
            }),
          );
        });
      });
      await page.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (request.resourceType() === "script") await ready;
        if (url.pathname.includes("/api/")) calls.push(url.pathname);
        if (url.origin === base) return route.continue();
        if (url.pathname.endsWith("/time"))
          return route.fulfill({ json: { serverTime: Date.now() } });
        if (url.pathname.endsWith("/klines"))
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
        return route.abort();
      });
      await page.addInitScript(() => {
        const stats = { cls: 0, lcp: 0 };
        Object.assign(window, { stats });
        for (const type of ["layout-shift", "largest-contentful-paint"].filter(
          (type) => PerformanceObserver.supportedEntryTypes.includes(type),
        ))
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if ("value" in entry && typeof entry.value === "number")
                stats.cls += entry.value;
              else stats.lcp = entry.startTime;
            }
          }).observe({ type, buffered: true });
      });
      const response = await page.goto(
        base + (detail ? `/coin/${symbol}` : "/"),
        { waitUntil: "commit" },
      );
      const html = await response?.text();
      await page.waitForTimeout(350);
      const first = await page.locator("body").innerText();
      resume();
      await page.waitForLoadState();
      await page.waitForTimeout(2000);
      const after = await page.locator("body").innerText();
      console.info(
        live,
        detail,
        JSON.stringify({
          inHTML: html
            ?.replace(/<script[^>]*>[\s\S]*?<\/script>/g, "")
            .includes(detail ? "Last market price" : "Market overview"),
          first: first.match(
            /Last market price|Loading market detail|Market overview|99\.00/g,
          ),
          after: after.match(/Last market price|Market overview|99\.00/g),
          calls,
          metrics: await page.evaluate(() => ({
            ttfb: performance
              .getEntriesByType("navigation")
              .map((n) => ("responseStart" in n ? n.responseStart : null)),
            fcp: performance.getEntriesByName("first-contentful-paint")[0]
              ?.startTime,
            stats: Reflect.get(window, "stats"),
            requests: performance.getEntriesByType("resource").length + 1,
          })),
        }),
      );
      expect(response?.status()).toBe(200);
      expect(first).toContain(detail ? "Last market price" : "Market overview");
      if (live) {
        expect(first).toContain("99.00");
        expect(after).toContain("99.00");
        expect(calls.filter((path) => path.endsWith("/klines"))).toHaveLength(
          1,
        );
        expect(calls.filter((path) => path === "socket")).toHaveLength(1);
      } else
        expect(
          calls.some((path) => path === "socket" || path.includes("/v3/")),
        ).toBe(false);
    });
  }
}
