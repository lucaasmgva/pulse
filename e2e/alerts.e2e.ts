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
test.describe("Contextual alerts", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 800 } });
  test("starts from both surfaces without silently replacing an edit", async ({
    page,
  }) => {
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const pair = page.getByLabel("Alert pair");
    const threshold = page.getByLabel("Threshold (USDT)");
    await page.goto("/");
    await button("Set alert for DEMO2USDT").tap();
    await expect(pair).toHaveValue("DEMO2USDT");
    await expect(threshold).toBeFocused();
    await threshold.fill("12.50");
    await button("Create alert").press("Enter");
    await expect(page.getByText("DEMO2USDT ≥ 12.50 USDT")).toBeVisible();
    await button("Edit").click();
    await threshold.fill("13.25");
    await page.getByRole("link", { name: "Details DEMO14 / USDT" }).click();
    const detail = page.getByRole("region", { name: "Market detail" });
    const start = detail.getByRole("button", {
      name: "Set alert for DEMO14USDT",
    });
    const dialogs: string[] = [];
    page.once("dialog", async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.dismiss();
    });
    await start.press("Enter");
    expect(dialogs).toEqual(["Discard your unsaved alert changes?"]);
    await expect(pair).toHaveValue("DEMO2USDT");
    await expect(threshold).toHaveValue("13.25");
    await button("Cancel edit").click();
    await expect(page.getByText("DEMO2USDT ≥ 12.50 USDT")).toBeVisible();
    await button("Edit").click();
    page.once("dialog", (dialog) => dialog.accept());
    await start.tap();
    await expect(pair).toHaveValue("DEMO14USDT");
    await expect(threshold).toHaveValue("");
    await threshold.fill("25");
    await button("Create alert").tap();
    await expect(page.getByText("DEMO14USDT ≥ 25 USDT")).toBeVisible();
    await page.reload();
    await expect(page.getByText("DEMO2USDT ≥ 12.50 USDT")).toBeVisible();
    await expect(page.getByText("DEMO14USDT ≥ 25 USDT")).toBeVisible();
  });
  test("filters Burst pairs, rejects free text and keeps native keyboard selection", async ({
    page,
  }) => {
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await page.goto("/");
    await button("Burst").tap();
    const pair = page.getByLabel("Alert pair");
    await expect(pair.getByRole("option")).toHaveCount(300);
    const filter = page.getByLabel("Filter markets");
    await filter.fill("unknown!");
    await expect(
      page.getByText(/No matching markets. Change the filter/),
    ).toBeVisible();
    await expect(button("Create alert")).toBeDisabled();
    await filter.fill("demo3");
    await expect(pair).toHaveValue("");
    await expect(button("Create alert")).toBeDisabled();
    await filter.press("Tab");
    await expect(pair).toBeFocused();
    await pair.press("Shift+Tab");
    await expect(filter).toBeFocused();
    await filter.press("Escape");
    await expect(filter).toHaveValue("demo3");
    await filter.press("Tab");
    await expect(pair).toBeFocused();
    await pair.selectOption("DEMO30USDT");
    await expect(pair).toHaveValue("DEMO30USDT");
    await filter.fill(" demo300 / usdt ");
    await expect(pair).toHaveValue("DEMO300USDT");
    for (const theme of ["Light", "Dark"]) {
      await button(theme).press("Enter");
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        theme.toLowerCase(),
      );
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await filter.focus();
        await filter.press("Tab");
        await expect(pair).toBeFocused();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        if (width === 360)
          expect(
            (
              await new AxeBuilder({ page })
                .include('[aria-labelledby="alerts-title"]')
                .analyze()
            ).violations,
          ).toEqual([]);
      }
    }
    await page.getByLabel("Threshold (USDT)").fill("30");
    await button("Create alert").click();
    await expect(page.getByText("DEMO300USDT ≥ 30 USDT")).toBeVisible();
  });
});
test("Calm seed 42 crosses once and returns to 99 on the overview", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Calm")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Seed 42", { exact: true })).toBeVisible();
  await button("Prepare 99").press("Enter");
  await button("Create alert").press("Enter");
  const notice = page
    .getByRole("region", { name: "Price alerts" })
    .locator('[aria-live="polite"]');
  await expect(notice).toBeEmpty();
  await expect(notice).toHaveAttribute("aria-atomic", "true");
  const probe = await page.evaluateHandle(() => {
    const updates: string[] = [];
    const live =
      '[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"], output';
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        const target =
          record.target instanceof Element
            ? record.target
            : record.target.parentElement;
        const text = target?.closest(live)?.textContent?.trim();
        if (text) updates.push(text);
      }
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    return { updates, observer };
  });
  const counter = page.getByText(/^Accepted items:/);
  const before = await counter.innerText();
  await expect(counter).not.toHaveText(before);
  expect(await probe.evaluate(({ updates }) => updates)).toEqual([]);
  await button("Run crossing").press("Enter");
  await expect(button("Prepare 99")).toBeFocused();
  const message = "Demo alert: DEMO1USDT crossed 100 at 101 USDT.";
  await expect(notice).toContainText(message);
  expect(await notice.ariaSnapshot()).toContain(message);
  const after = await counter.innerText();
  await expect(counter).not.toHaveText(after);
  expect(
    await probe.evaluate(({ updates, observer }) => {
      observer.disconnect();
      return updates;
    }),
  ).toEqual([message]);
  await probe.dispose();
  await expect(page.getByText(/3\/3 items accepted/)).toBeVisible();
  await expect(page.getByText(/Triggered ·/)).toHaveCount(1);
  await expect(
    page.getByText("Demo alert: DEMO1USDT crossed 100 at 101 USDT"),
  ).toBeVisible();
  await expect(page.getByRole("row", { name: /DEMO1 \/ USDT/ })).toContainText(
    "99 USDT",
  );
  await expect(button("Run crossing")).toBeDisabled();
  expect(
    await page.evaluate(() => Reflect.get(window, "notificationCalls")),
  ).toEqual([]);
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
  const advanced = page.getByText("Advanced simulation controls");
  if (await advanced.isVisible()) await advanced.click();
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
  const invalid = page.getByLabel("Threshold (USDT)");
  await expect(invalid).toBeFocused();
  await expect(invalid).toHaveAttribute("aria-invalid", "true");
  await expect(invalid).toHaveAccessibleDescription(/positive decimal/);
  await page.getByLabel("Threshold (USDT)").fill("90.50");
  await expect(invalid).toHaveAttribute("aria-invalid", "false");
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Condition", exact: true })
    .selectOption("below");
  await button("Save changes").click();
  await expect(panel.getByText(/≤ 90.50 USDT/)).toBeVisible();
  const adv2 = page.getByText("Advanced simulation controls");
  if (await adv2.isVisible()) await adv2.click();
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
test("profile changes preserve the draft but invalidate scenario readiness", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Prepare 99").click();
  await button("Create alert").click();
  await expect(button("Run crossing")).toBeEnabled();
  await button("Burst").click();
  const pair = page.getByLabel("Alert pair");
  await expect(pair.getByRole("option")).toHaveCount(300);
  await expect(button("Run crossing")).toBeDisabled();
  await button("Edit").click();
  await pair.selectOption("DEMO300USDT");
  const threshold = page.getByLabel("Threshold (USDT)");
  await threshold.fill("35.75");
  await button("Calm").click();
  await expect(page.getByRole("table")).toHaveAttribute("aria-rowcount", "31");
  await expect(button("Save changes")).toBeDisabled();
  await expect(pair).toHaveValue("");
  await button("Burst").click();
  await expect(pair).toHaveValue("DEMO300USDT");
  await expect(threshold).toHaveValue("35.75");
  await button("Save changes").click();
  await expect(page.getByText("DEMO300USDT ≥ 35.75 USDT")).toBeVisible();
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
test("a stale tab cannot overwrite a newer edit or a suspended rule", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByLabel("Alert pair").waitFor();
  const key = "pulse:demo:alerts";
  await page.evaluate((k) => {
    const a = {
      id: "A",
      mode: "demo",
      symbol: "DEMO1USDT",
      quoteAsset: "USDT",
      direction: "above",
      threshold: "500",
    };
    localStorage.setItem(
      k,
      JSON.stringify({
        version: 1,
        state: { records: [a, { ...a, id: "B", symbol: "DEMO999USDT" }] },
      }),
    );
  }, key);
  await page.reload();
  await expect(page.getByText(/Suspended ·/)).toBeVisible();
  const writer = await context.newPage();
  await writer.goto("/");
  await writer
    .getByRole("button", { name: "Edit", exact: true })
    .first()
    .click();
  await writer.getByLabel("Threshold (USDT)").fill("550");
  await writer.getByRole("button", { name: "Save changes" }).click();
  const read = () => page.evaluate((k) => localStorage.getItem(k), key);
  const saved = await read();
  expect(JSON.parse(saved ?? "null").state.records).toMatchObject([
    { id: "A", threshold: "550" },
    { id: "B", suspended: true },
  ]);
  await writer.close();
  await page.getByLabel("Threshold (USDT)").fill("600");
  await page.getByRole("button", { name: "Create alert" }).click();
  await expect(page.getByText(/Alerts changed in another tab/)).toBeVisible();
  expect(await read()).toBe(saved);
});
test("unavailable alerts survive a crossing and removal; resume requires review", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByLabel("Alert pair").waitFor();
  const key = "pulse:demo:alerts";
  await page.evaluate((k) => {
    const b = {
      id: "B",
      mode: "demo",
      symbol: "DEMO999USDT",
      quoteAsset: "USDT",
      direction: "above",
      threshold: "500",
    };
    localStorage.setItem(
      k,
      JSON.stringify({
        version: 1,
        state: {
          records: [b, { ...b, id: "E", symbol: "DEMO2USDT", suspended: true }],
        },
      }),
    );
  }, key);
  await page.reload();
  const panel = page.locator('[aria-labelledby="alerts-title"]');
  const resume = panel.getByRole("button", { name: "Resume", exact: true });
  await expect(resume.first()).toBeDisabled();
  await expect(panel.getByText(/Suspended ·/)).toHaveCount(2);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-labelledby="alerts-title"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  await panel.getByRole("button", { name: "Prepare 99" }).click();
  await panel.getByRole("button", { name: "Create alert" }).click();
  await panel.getByRole("button", { name: "Run crossing" }).click();
  await expect(panel.getByText(/Triggered ·/)).toHaveCount(1);
  const read = () =>
    page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k) ?? "null").state.records,
      key,
    );
  expect(await read()).toMatchObject([
    { id: "B", suspended: true },
    { id: "E", suspended: true },
    { trigger: { price: "101" } },
  ]);
  await panel.getByRole("button", { name: "Remove" }).last().click();
  await page.reload();
  await expect(resume).toHaveCount(2);
  await resume.last().press("Enter");
  await expect(resume).toHaveCount(1);
  await expect(page.getByLabel("Threshold (USDT)")).toBeFocused();
  const rows = await read();
  expect(rows).toMatchObject([{ id: "B", suspended: true }, { id: "E" }]);
  expect(rows[1]).not.toHaveProperty("suspended");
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
