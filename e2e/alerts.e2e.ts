import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === "http://127.0.0.1:31725"
      ? route.continue()
      : route.abort(),
  );
  await page.addInitScript(() => {
    const calls: string[] = [];
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: class MockNotification {
        static permission: NotificationPermission = "default";
        static async requestPermission() {
          calls.push("request");
          MockNotification.permission = "granted";
          return MockNotification.permission;
        }
        constructor() {
          calls.push("sent");
        }
      },
    });
    Object.assign(window, { notificationCalls: calls });
  });
});
test("demo crosses once away from the watchlist across routes and intervals", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await expect(button("Watchlist (0)")).toBeVisible();
  await button("Prepare 99").click();
  await button("Create alert").click();
  await page.getByRole("link", { name: "Details DEMO14 / USDT" }).click();
  await button("5m").click();
  await expect(button("5m")).toHaveAttribute("aria-pressed", "true");
  const panel = page.getByRole("region", { name: "Price alerts" });
  const notice = panel.locator("[aria-live=polite]");
  await button("Run crossing").click();
  await expect(notice).toContainText(
    "Demo alert: DEMO1USDT crossed 100 at 101 USDT",
  );
  await expect(panel.getByText(/3\/3 items accepted/)).toBeVisible();
  await expect(button("Run crossing")).toBeDisabled();
  await expect(panel.getByText(/Triggered/)).toHaveCount(1);
  await button("Disconnect").click();
  await expect(panel.getByText(/Triggered/)).toBeVisible();
  await button("Reconnect").click();
  await page.goBack();
  await expect(page.getByRole("row", { name: /DEMO1 \/ USDT/ })).toContainText(
    "99 USDT",
  );
  expect(
    await page.evaluate(() => Reflect.get(window, "notificationCalls")),
  ).toEqual([]);
  await page.reload();
  await expect(panel.getByText(/Triggered/)).toBeVisible();
  await expect(notice).toBeEmpty();
  await button("Prepare 99").click();
  await button("Rearm").click();
  await button("Run crossing").click();
  await expect(notice).toContainText("101 USDT");
  await button("Edit").click();
  await page.getByLabel("Threshold (USDT)").fill("0");
  await button("Save changes").click();
  await expect(panel.getByRole("alert")).toContainText("positive decimal");
  await page.getByLabel("Threshold (USDT)").fill("90.50");
  await page
    .getByRole("combobox", { name: "Condition", exact: true })
    .selectOption("below");
  await button("Save changes").click();
  await expect(panel.getByText(/≤ 90.50 USDT/)).toBeVisible();
  await button("Disconnect").click();
  await expect(panel.getByText(/Pending/)).toBeVisible();
  await button("Remove").click();
  await expect(panel.getByText("No alerts yet.")).toBeVisible();
  await expect(page.getByLabel("Threshold (USDT)")).toBeFocused();
  await page.reload();
  await expect(panel.getByText("No alerts yet.")).toBeVisible();
  expect(
    await page.evaluate(() => Reflect.get(window, "notificationCalls")),
  ).toEqual([]);
});
test("Burst-only alert survives profile change and is not promoted by a snapshot", async ({
  page,
}) => {
  await page.goto("/");
  const pair = page.getByLabel("Alert pair");
  const options = pair.locator("option");
  await expect(options).toHaveCount(30);
  await page.getByRole("button", { name: "Burst", exact: true }).click();
  await expect(options).toHaveCount(300);
  await pair.selectOption("DEMO300USDT");
  await page.getByLabel("Threshold (USDT)").fill("500");
  await page.getByRole("button", { name: "Create alert" }).click();
  await page.getByRole("button", { name: "Calm", exact: true }).click();
  await expect(page.getByText(/Outside current coverage/)).toBeVisible();
  await expect(page.getByText(/Pending ·/)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-labelledby="alerts-title"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.evaluate(() => localStorage.setItem("pulse:demo:alerts", "{"));
  await page.reload();
  await expect(page.getByText(/Saved alerts could not/)).toBeVisible();
});
test("intercepted adapter sends one mocked notification after explicit permission", async ({
  page,
}) => {
  let emit = (price: string): void => {
    throw Error(`Socket missing for ${price}`);
  };
  await page.routeWebSocket(/.*/, (ws) => {
    ws.onMessage((raw) => {
      const msg = JSON.parse(raw.toString());
      ws.send(JSON.stringify({ id: msg.id, result: ["!miniTicker@arr"] }));
      emit = (c: string) => {
        ws.send(
          JSON.stringify({
            stream: "!miniTicker@arr",
            data: [
              {
                e: "24hrMiniTicker",
                s: "DEMO1USDT",
                E: Date.now() - 50,
                o: "99",
                h: "101",
                l: "99",
                c,
                v: "1",
                q: c,
              },
            ],
          }),
        );
      };
      emit("99");
    });
  });
  await page.setExtraHTTPHeaders({ "x-pulse-transport": "intercepted" });
  await page.goto("/");
  await expect(page.getByText("Fresh", { exact: true })).toBeVisible();
  const calls = () =>
    page.evaluate(() => Reflect.get(window, "notificationCalls"));
  expect(await calls()).toEqual([]);
  await page
    .getByRole("button", { name: "Enable system notifications" })
    .click();
  await expect(page.getByText("System notifications: enabled")).toBeVisible();
  await page.getByLabel("Threshold (USDT)").fill("100");
  await page.getByRole("button", { name: "Create alert" }).click();
  emit("99");
  await expect(page.getByText(/Armed ·/)).toBeVisible();
  emit("101");
  emit("99");
  emit("101");
  await expect(page.getByText(/Triggered ·/)).toBeVisible();
  expect(await calls()).toEqual(["request", "sent"]);
});
