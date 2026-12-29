import { afterEach, expect, it, vi } from "vitest";
import { createDemo } from "../feed/demo";
import { createMarket } from "../feed/market";
import { configure, createBook, interrupt, restoreAlerts } from "./engine";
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
const key = "pulse:demo:alerts";
const bRule = { ...config, id: "B", symbol: "DEMO2USDT" };
const dRule = { ...config, id: "D", trigger: { ...trigger, id: "D" } };
const cRule = { ...config, id: "C", threshold: "125" };
const seed = [config, bRule, dRule];

it.each(["missing", "halted", "empty"])(
  "preserves A/B/D across C writes with a %s catalog",
  async (scenario) => {
    const data = storage();
    const original = alertPreferences("demo", catalog);
    await original.restore();
    original.bind().changed(restoreAlerts(seed, "demo", catalog), true);
    const partial = new Map(catalog);
    if (scenario === "empty") partial.clear();
    else if (scenario === "missing") partial.delete(bRule.symbol);
    else
      partial.set(bRule.symbol, {
        ...demo.catalog.symbols[1],
        status: "BREAK",
      });
    const p = alertPreferences("demo", partial);
    await p.restore();
    const session = p.bind();
    const initial = interrupt({
      ...createBook(origin),
      alerts: session.initial,
    });
    if (scenario === "empty") partial.set(symbol, demo.catalog.symbols[0]);
    const created = configure(initial, partial, "create", cRule);
    session.changed(created.alerts, true);
    const edited = configure(created, partial, "edit", {
      ...cRule,
      threshold: "126",
    });
    session.changed(edited.alerts, true);
    const raw = () => JSON.parse(data.get(key) ?? "null").state.records;
    expect(raw()).toMatchObject([
      config,
      bRule,
      dRule,
      { ...cRule, threshold: "126" },
    ]);
    expect(initial.alerts.map((a) => a.state)).toEqual([
      scenario === "empty" ? "suspended" : "pending",
      "suspended",
      "triggered",
    ]);
    const again = alertPreferences("demo", catalog);
    await again.restore();
    const bound = again.bind();
    expect(bound.initial.map((a) => a.state)).toEqual([
      scenario === "empty" ? "suspended" : "pending",
      "suspended",
      "triggered",
      "pending",
    ]);
    expect(again.view.getState().sequence).toBe(0);
    const resumed = configure(
      { ...createBook(origin), alerts: bound.initial },
      catalog,
      "rearm",
      "B",
    );
    expect(resumed.alerts[1].state).toBe("pending");
    bound.changed(resumed.alerts, true);
    expect(raw()[1]).toEqual(bRule);
  },
);

const encode = (records: unknown, version = 1) =>
  JSON.stringify({ version, state: { records } });
it("rechecks availability on bind and protects the raw rule after a quote change", async () => {
  const data = storage();
  data.set(key, encode(seed));
  const current = new Map(catalog);
  const p = alertPreferences("demo", catalog);
  await p.restore();
  current.delete(bRule.symbol);
  expect(p.bind(undefined, current).initial[1].state).toBe("suspended");
  const saved = data.get(key);
  expect(saved).toContain('"suspended":true');
  current.set(bRule.symbol, { ...demo.catalog.symbols[1], quoteAsset: "USD" });
  const next = p.bind(undefined, current);
  expect(next.initial).toEqual([]);
  expect(p.view.getState().warning).toBe(true);
  next.changed(restoreAlerts([cRule], "demo", catalog), true);
  expect(data.get(key)).toBe(saved);
});
it.each([
  "{",
  "null",
  "{}",
  encode(seed, 2),
  encode([config, config]),
  encode([{ ...config, mode: "live" }]),
  encode([{ ...config, quoteAsset: "USD" }]),
  encode([{ ...config, trigger: { ...trigger, price: "99" } }]),
  encode([{ ...bRule, trigger }]),
  encode(Array.from({ length: 51 }, (_, i) => ({ ...config, id: String(i) }))),
])("keeps untrusted bytes after a durable change %#", async (raw) => {
  const data = storage();
  data.set(key, raw);
  const p = alertPreferences("demo", catalog);
  await p.restore();
  p.bind().changed(restoreAlerts([cRule], "demo", catalog), true);
  expect(data.get(key)).toBe(raw);
  expect(p.view.getState().warning).toBe(true);
});
it("writes a suspension once, counts it at capacity and protects another tab's edit", async () => {
  const data = storage();
  const partial = new Map(catalog);
  partial.delete(bRule.symbol);
  const rows = [
    bRule,
    ...Array.from({ length: 49 }, (_, i) => ({ ...config, id: String(i) })),
  ];
  data.set(key, encode(rows));
  const write = vi.spyOn(localStorage, "setItem");
  const p = alertPreferences("demo", partial);
  await p.restore();
  const fresh = alertPreferences("demo", catalog);
  await fresh.restore();
  expect(write).toHaveBeenCalledTimes(1);
  const first = p.bind();
  const other = fresh.bind();
  expect(other.initial[0].state).toBe("suspended");
  expect(() =>
    configure(
      { ...createBook(origin), alerts: first.initial },
      partial,
      "create",
      cRule,
    ),
  ).toThrow(/limit/);
  other.changed(other.initial.slice(0, -1), true);
  const saved = data.get(key);
  first.changed(first.initial.slice(0, -2), true);
  expect(p.view.getState().conflict).toBe(true);
  expect(data.get(key)).toBe(saved);
});
it("keeps original bytes on quota failure and retains the suspended session", async () => {
  const data = storage();
  data.set(key, encode(seed));
  vi.spyOn(localStorage, "setItem").mockImplementation(() => {
    throw Error("quota");
  });
  const p = alertPreferences("demo", new Map());
  await p.restore();
  const session = p.bind();
  session.changed(session.initial.slice(1), true);
  expect(p.view.getState().warning).toBe(true);
  expect(p.bind().initial.map((a) => a.state)).toEqual([
    "suspended",
    "triggered",
  ]);
  expect(data.get(key)).toBe(encode(seed));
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
