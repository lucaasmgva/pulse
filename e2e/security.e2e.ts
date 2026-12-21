import { expect, test } from "@playwright/test";

const demo = "http://127.0.0.1:31725";

test("production policy blocks eval inside an authorized document script", async ({
  page,
  request,
}) => {
  const response = await request.get("/");
  const policy = response.headers()["content-security-policy"];
  const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
  if (!nonce) throw Error("Missing script nonce");
  // Browser automation evaluation is not a reliable test of document CSP.
  await page.route("**/policy-check", (route) =>
    route.fulfill({
      contentType: "text/html",
      headers: { "Content-Security-Policy": policy },
      body: `<!doctype html><title>pending</title><script nonce="${nonce}">
      document.addEventListener('securitypolicyviolation', event => {
        if (event.disposition === 'enforce' && event.effectiveDirective === 'script-src') document.title = 'blocked';
      });
      try { window.eval('1'); document.title = 'allowed'; } catch (error) { if (error.name !== 'EvalError') throw error; }
    </script>`,
    }),
  );
  await page.goto("/policy-check");
  await expect(page).toHaveTitle("blocked");
});
const live = "http://127.0.0.1:31726";
const endpoints =
  "wss://data-stream.binance.vision https://data-api.binance.vision";

test("CSP permits hydration, theme, virtualization and charts without violations", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(`CSP: ${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  await page.goto("/");
  await expect(page.getByRole("table")).toHaveAttribute("aria-rowcount", "31");
  const light = page.getByRole("button", { name: "Light", exact: true });
  await light.click();
  await expect(light).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Burst" }).click();
  const table = page.getByRole("table");
  await expect(table).toHaveAttribute("aria-rowcount", "301");
  await table.getByRole("button", { name: "Pair", exact: true }).press("End");
  await expect(table.getByRole("rowheader").last()).toHaveText(
    "DEMO300 / USDT",
  );
  await page.getByRole("link", { name: "Details DEMO14 / USDT" }).click();
  await expect(page.locator("figure path.recharts-line-curve")).toBeVisible();
  await page.reload();
  await expect(page.locator("figure path.recharts-line-curve")).toBeVisible();
  expect(errors).toEqual([]);
});

for (const origin of [demo, live]) {
  const simulated = origin === demo;
  const symbol = simulated ? "DEMO14USDT" : "BTCUSDT";
  test(`document policies and response types for ${symbol}`, async ({
    request,
  }) => {
    const seen = new Set<string>();
    async function document(
      path: string,
      status: number,
      headers: Record<string, string> = {},
      extras = simulated ? "" : endpoints,
    ) {
      const response = await request.get(origin + path, {
        headers,
        maxRedirects: 0,
      });
      expect(response.status(), path).toBe(status);
      expect(response.headers()["content-type"]).toContain("text/html");
      const csp = response.headers()["content-security-policy"] ?? "";
      const directives = csp.split(/;\s*/);
      const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
      if (!nonce) throw Error(`Missing nonce on ${path}`);
      expect(seen.has(nonce)).toBe(false);
      seen.add(nonce);
      expect(directives).toEqual(
        expect.arrayContaining([
          `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
          `connect-src 'self'${extras ? ` ${extras}` : ""}`,
          "style-src 'self'",
          "style-src-elem 'self'",
          "style-src-attr 'none'",
          "object-src 'none'",
          "frame-ancestors 'none'",
          "base-uri 'none'",
        ]),
      );
      expect(csp).not.toMatch(/unsafe-eval|unsafe-inline/);
      const html = await response.text();
      const scripts = html.match(/<script\b[^>]*>/g) ?? [];
      expect(scripts.length).toBeGreaterThan(0);
      for (const tag of scripts)
        expect(tag, path).toContain(`nonce="${nonce}"`);
      return html;
    }
    await document("/", 200);
    await document("/", 200);
    await document(`/coin/${symbol}`, 200);
    await document("/coin/INVALID", 404);
    for (const path of ["/missing", "/api/unknown", "/nested/missing"]) {
      expect(await document(path, 404)).toContain("Page not found");
    }
    const intercepted = { "x-pulse-transport": "intercepted" };
    if (simulated) {
      await document("/", 200, intercepted, "ws://127.0.0.1:31725");
    } else {
      await document("/", 200, intercepted);
      await document("/", 200, { cookie: "pulse-demo=1" }, "");
      expect(await document("/", 200, { "x-live-case": "network" })).toContain(
        "Binance unavailable",
      );
    }
    const og = await request.get(`${origin}/coin/${symbol}/opengraph-image`);
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toContain("image/png");
    const refresh = `${origin}/api/snapshot?profile=calm`;
    const snapshot = await request.get(refresh);
    expect(snapshot.status()).toBe(200);
    expect(snapshot.headers()["content-type"]).toContain("application/json");
    expect(snapshot.headers()["cache-control"]).toContain("no-store");
    expect(await snapshot.json()).toMatchObject({
      source: simulated ? "demo" : "binance",
    });
    for (const query of ["&profile=calm", "&url=other", "x"]) {
      expect((await request.get(refresh + query)).status()).toBe(400);
    }
    if (!simulated) {
      const error = await request.get(refresh, {
        headers: { "x-live-case": "timeout" },
      });
      expect(error.status()).toBe(503);
      expect(await error.text()).toBe("");
    }
    const history = `${origin}/api/klines?symbol=DEMO14USDT&interval=1m&seed=42&cursor=0&limit=`;
    const valid = await request.get(`${history}120`);
    expect(valid.status()).toBe(200);
    expect(valid.headers()["content-type"]).toContain("application/json");
    expect((await valid.json()).source).toBe("demo");
    for (const suffix of ["0", "121", "1&limit=1", "1&url=other"]) {
      const bad = await request.get(history + suffix);
      expect(bad.status()).toBe(400);
      expect(await bad.json()).toEqual({
        error: "Invalid demo history request",
      });
    }
  });
}
