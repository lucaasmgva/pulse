import { afterEach, expect, it, vi } from "vitest";
import { createDemo } from "../feed/demo";
import { createMarket } from "../feed/market";
import { restoreAlerts } from "./engine";
import { alertPreferences } from "./preferences";

const demo = createDemo({
  profile: "calm",
  seed: 42,
  durationMs: 60000,
  generation: 1,
});
const catalog = new Map(demo.catalog.symbols.map((p) => [p.symbol, p]));
const origin = { source: "demo", generation: 1 } as const;
const symbol = "DEMO1USDT";
const config = {
  mode: "demo",
  id: "one",
  direction: "above",
  threshold: "100",
  symbol,
  quoteAsset: "USDT",
};
const trigger = { ...origin, id: "one", price: "101", eventMs: 120000 };
const storage = () => {
  const map = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => map.set(k, v),
  });
  return map;
};
afterEach(() => {
  vi.unstubAllGlobals();
});
it("rejects incompatible, duplicate, excessive and forged records", () => {
  for (const rows of [
    [config, config],
    [{ ...config, mode: "live" }],
    [{ ...config, quoteAsset: "USD" }],
    [{ ...config, threshold: "0" }],
    [{ ...config, trigger: { ...trigger, price: "99" } }],
    [{ ...config, trigger: { ...trigger, source: "binance" } }],
    Array.from({ length: 51 }, (_, id) => ({ ...config, id: String(id) })),
  ])
    expect(() => restoreAlerts(rows, "demo", catalog)).toThrow();
  expect(
    restoreAlerts([{ ...config, state: "armed" }], "demo", catalog)[0].state,
  ).toBe("pending");
});
it("persists a crossing before publication, restores without reannouncing and removes it", async () => {
  const data = storage();
  const p = alertPreferences("demo", catalog);
  await p.restore();
  const send = vi.fn();
  const market = createMarket({
    catalog,
    origin,
    now: () => 10,
    symbols: [symbol],
    visibility: Object.assign(new EventTarget(), { hidden: false }),
    maxAgeMs: 500,
    silenceMs: 1000,
    assess: () => ({ accepted: true, freshness: "fresh" }),
    rules: p.bind(send),
  });
  market.ingest(demo.crossing(10, 0, true));
  market.rule("create", config);
  expect(p.view.getState().alerts[0].state).toBe("armed");
  const copy = alertPreferences("demo", catalog);
  await copy.restore();
  expect(copy.view.getState().alerts[0].state).toBe("pending");
  const notices: string[] = [];
  const unsubscribe = market.view.subscribe(() =>
    notices.push(p.view.getState().alerts[0].state),
  );
  const packet = demo.crossing(10, 1, false);
  const result = market.ingest(packet);
  expect(result.triggers).toHaveLength(1);
  expect(result.triggers[0].price).toBe("101");
  expect(market.view.select(symbol)(market.view.getState())?.close).toBe("99");
  expect(market.ingest(packet).triggers).toEqual([]);
  expect(p.view.getState().sequence).toBe(1);
  expect(send).not.toHaveBeenCalled();
  const restored = alertPreferences("demo", catalog);
  await restored.restore();
  expect(restored.view.getState().alerts[0].state).toBe("triggered");
  expect(restored.view.getState().announcement).toBe("");
  market.rule("rearm", "one");
  market.interrupt();
  expect(p.view.getState().alerts[0].state).toBe("pending");
  const single = JSON.parse(packet.text);
  single.data = [single.data[1]];
  market.ingest({ ...packet, text: JSON.stringify(single) });
  expect(p.view.getState().alerts[0].state).toBe("beyond");
  market.ingest(demo.crossing(10, 2, true));
  market.ingest({ ...packet, text: JSON.stringify(single) });
  expect(notices.at(-1)).toBe("triggered");
  unsubscribe();
  market.rule("remove", "one");
  expect(market.alerts()).toEqual([]);
  expect(data.get("pulse:demo:alerts")).not.toContain("one");
  market.dispose();
});
it("preserves a newer rule when a stale tab triggers its local copy", async () => {
  const data = storage();
  const a = alertPreferences("demo", catalog);
  const b = alertPreferences("demo", catalog);
  await a.restore();
  const first = a.bind();
  first.changed(restoreAlerts([config], "demo", catalog), true);
  await b.restore();
  const second = b.bind();
  first.changed(
    restoreAlerts([{ ...config, threshold: "105" }], "demo", catalog),
    true,
  );
  const saved = data.get("pulse:demo:alerts");
  const hit = restoreAlerts([{ ...config, trigger }], "demo", catalog);
  second.changed(hit, true);
  expect(b.view.getState()).toMatchObject({
    conflict: true,
    sequence: 1,
    alerts: [{ state: "triggered" }],
  });
  expect(data.get("pulse:demo:alerts")).toBe(saved);
  const fresh = alertPreferences("demo", catalog);
  await fresh.restore();
  expect(fresh.bind().initial[0]).toMatchObject({
    threshold: "105",
    state: "pending",
  });
});
it("isolates modes and retains preferences in memory when storage fails", async () => {
  const data = storage();
  data.set("pulse:demo:alerts", "{");
  const p = alertPreferences("demo", catalog);
  await p.restore();
  expect(p.view.getState().warning).toBe(true);
  const live = alertPreferences("live", catalog);
  await live.restore();
  expect(live.view.getState().warning).toBe(false);
  vi.stubGlobal("localStorage", {
    setItem() {
      throw Error("blocked");
    },
    getItem() {
      throw Error("blocked");
    },
  });
  const offline = alertPreferences("demo", catalog);
  await offline.restore();
  offline.bind().changed(restoreAlerts([config], "demo", catalog), true);
  expect(offline.bind().initial).toHaveLength(1);
  expect(offline.view.getState().warning).toBe(true);
});
