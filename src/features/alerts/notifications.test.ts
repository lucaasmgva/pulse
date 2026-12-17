import { expect, it, vi } from "vitest";
import type { Alert } from "./engine";
import { notifications } from "./notifications";

const hit: Extract<Alert, { state: "triggered" }> = {
  state: "triggered",
  id: "a",
  mode: "live",
  symbol: "DEMO1USDT",
  direction: "above",
  threshold: "100",
  quoteAsset: "USDT",
  trigger: {
    source: "binance",
    generation: 1,
    id: "a",
    eventMs: 1,
    price: "101",
  },
};
it("requires explicit opt-in, live origin, active page and current permission", async () => {
  const sent = vi.fn();
  let active = true;
  class Fake {
    static permission: NotificationPermission = "default";
    static requestPermission = vi.fn(async () => {
      Fake.permission = "granted";
      return Fake.permission;
    });
    constructor(title: string, options: NotificationOptions) {
      sent(title, options);
    }
  }
  const demo = notifications("demo", Fake, () => true);
  expect(await demo.enable()).toBe("unavailable");
  expect(demo.send(hit)).toBe(false);
  const live = notifications("live", Fake, () => active);
  expect(live.send(hit)).toBe(false);
  expect(Fake.requestPermission).not.toHaveBeenCalled();
  expect(await live.enable()).toBe("enabled");
  expect(Fake.requestPermission).toHaveBeenCalledOnce();
  expect(live.send(hit)).toBe(true);
  expect(live.send({ ...hit, mode: "demo" })).toBe(false);
  active = false;
  expect(live.send(hit)).toBe(false);
  active = true;
  Fake.permission = "denied";
  expect(live.send(hit)).toBe(false);
  expect(await live.enable()).toBe("denied");
  expect(sent).toHaveBeenCalledOnce();
  expect(await notifications("live", undefined, () => true).enable()).toBe(
    "unavailable",
  );
});
