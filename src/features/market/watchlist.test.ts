import { afterEach, expect, it, vi } from "vitest";
import { featured } from "../feed/dashboard-data";
import { createWatchlist } from "./watchlist";

afterEach(() => {
  vi.unstubAllGlobals();
});
it("isolates SSR stores and hydrates only validated unique keys", async () => {
  const stored = {
    state: { symbols: [featured[0], featured[0], "UNKNOWN"] },
    version: 1,
  };
  const warn = vi.fn();
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(stored) });
  const first = createWatchlist(warn),
    second = createWatchlist(warn);
  expect(first.getState().symbols).toEqual([]);
  await first.persist.rehydrate();
  expect(first.getState().symbols).toEqual([featured[0]]);
  expect(second.getState().symbols).toEqual([]);
  stored.state.symbols = Array(7).fill(featured[0]);
  await second.persist.rehydrate();
  expect(second.getState().symbols).toEqual([]);
  expect(warn).toHaveBeenCalledOnce();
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
