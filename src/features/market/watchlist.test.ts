import { afterEach, expect, it, vi } from "vitest";
import { featured } from "../feed/dashboard-data";
import { createWatchlist, highlights } from "./watchlist";

afterEach(() => {
  vi.unstubAllGlobals();
});
it("isolates SSR stores and hydrates only validated unique keys", async () => {
  const stored = {
    state: { symbols: [featured[0], featured[0], "UNKNOWN"] },
    version: 1,
  };
  const warn = vi.fn();
  vi.stubGlobal("localStorage", {
    getItem: () => JSON.stringify(stored),
    setItem: vi.fn(),
  });
  const first = createWatchlist(warn),
    second = createWatchlist(warn);
  expect(first.getState().symbols).toEqual([]);
  await first.persist.rehydrate();
  expect(first.getState().symbols).toEqual([featured[0]]);
  expect(second.getState().symbols).toEqual([]);
  expect(warn).toHaveBeenCalledOnce();
  warn.mockClear();
  stored.state.symbols = Array(7).fill(featured[0]);
  await second.persist.rehydrate();
  expect(second.getState().symbols).toEqual([]);
  expect(warn).toHaveBeenCalledOnce();
});
it("keeps stale favorites local until reload even if storage changes back", async () => {
  let raw: string | null = null;
  vi.stubGlobal("localStorage", {
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value;
    },
    removeItem: () => {
      raw = null;
    },
  });
  const conflict = vi.fn();
  const a = createWatchlist(vi.fn());
  const b = createWatchlist(vi.fn(), "demo", conflict);
  await a.persist.rehydrate();
  await b.persist.rehydrate();
  a.setState({ symbols: [featured[0]] });
  const saved = raw;
  b.setState({ symbols: [featured[1]] });
  expect(b.getState().symbols).toEqual([featured[1]]);
  expect(raw).toBe(saved);
  b.persist.clearStorage();
  expect(raw).toBe(saved);
  a.persist.clearStorage();
  b.setState({ symbols: [featured[2]] });
  expect(raw).toBeNull();
  expect(conflict).toHaveBeenCalledOnce();
});
it("prioritizes editorial pairs and fills gaps in stable symbol order", () => {
  const keys = [
    "ZZZUSDT",
    "XRPUSDT",
    "AAAUSDT",
    "BTCUSDT",
    "SOLUSDT",
    "ETHUSDT",
    "ADAUSDT",
  ];
  const expected = [
    "BTCUSDT",
    "ETHUSDT",
    "SOLUSDT",
    "XRPUSDT",
    "ADAUSDT",
    "AAAUSDT",
  ];
  expect(highlights(new Set(keys))).toEqual(expected);
  expect(highlights(new Set(keys.reverse()))).toEqual(expected);
  expect(highlights(new Set())).toEqual([]);
});
it("migrates in saved order independently of the current catalog and keeps v2 beyond six", async () => {
  const warn = vi.fn();
  const key = "pulse:binance:watchlist";
  const data = new Map([
    [
      key,
      JSON.stringify({
        version: 1,
        state: { symbols: ["OLDUSDT", "BTCUSDT", "OLDUSDT", "bad/key"] },
      }),
    ],
  ]);
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
  });
  const first = createWatchlist(warn, "binance");
  await first.persist.rehydrate();
  expect(JSON.parse(data.get(key) ?? "null")).toEqual({
    version: 2,
    state: { symbols: ["OLDUSDT", "BTCUSDT"] },
  });
  expect(warn).toHaveBeenCalledOnce();
  const symbols = [...first.getState().symbols, "A", "B", "C", "D", "E"];
  first.setState({ symbols });
  const next = createWatchlist(warn, "binance");
  await next.persist.rehydrate();
  expect(next.getState().symbols).toEqual(symbols);
  const demo = createWatchlist(warn);
  await demo.persist.rehydrate();
  expect(demo.getState().symbols).toEqual([]);
});
it("keeps changes in memory when browser storage is denied", async () => {
  const warn = vi.fn();
  vi.stubGlobal("localStorage", {
    getItem() {
      throw Error("denied");
    },
    setItem() {
      throw Error("denied");
    },
  });
  const prefs = createWatchlist(warn);
  await prefs.persist.rehydrate();
  prefs.setState({ symbols: [featured[1]] });
  expect(prefs.getState().symbols).toEqual([featured[1]]);
  expect(warn).toHaveBeenCalled();
});
