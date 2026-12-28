import { expect, it } from "vitest";
import { candleDomains, candleShape, candleTick } from "./candle-geometry";
import { decode, epoch, merge, spans } from "./candles";
import { historyRows, observation } from "./fixture";

const symbol = "DEMO14USDT";
it("removes axis noise without collapsing tightly spaced ticks", () => {
  expect(candleTick([108, 118])(117.88499999999999)).toBe("117.885");
  const tick = candleTick([100, 100.00000001]);
  expect(tick(100.000000002)).not.toEqual(tick(100.000000003));
});
const base = observation(symbol, "1m", 42, 0);
const x = (t: number) => 10 + (t - epoch) / 6000;
const y = (v: number) => 120 - v;
it.each([
  ["100", "103", 1],
  ["103", "100", -1],
  ["100.0", "100", 0],
] as const)(
  "projects %s to %s without changing body or wick",
  (open, close, direction) => {
    const bar = candleShape(
      { ...base, open, close, low: "90", high: "112" },
      x,
      y,
    );
    expect(bar).toMatchObject({
      center: 10,
      direction,
      high: 8,
      low: 30,
      top: direction ? 17 : 20,
      bottom: 20,
    });
    expect(bar?.width).toBeCloseTo(7.2);
  },
);
it("keeps missing slots empty without widening adjacent bodies", () => {
  const next = { ...base, openMs: epoch + 3 * spans["1m"] };
  expect(candleDomains([base, next])?.x).toEqual([
    epoch - 30000,
    epoch + 210000,
  ]);
  expect(candleShape(next, x, y)).toEqual({
    ...candleShape(base, x, y),
    center: 40,
  });
});
it("handles empty, flat, tiny and unavailable scales", () => {
  expect(candleDomains([])).toBeNull();
  for (const price of ["1", "0.000000000000000001"]) {
    const flat = {
      ...base,
      open: price,
      high: price,
      low: price,
      close: price,
    };
    const d = candleDomains([flat]);
    expect(d?.y[0]).toBeLessThan(Number(price));
    expect(d?.y[1]).toBeGreaterThan(Number(price));
    expect(candleShape(flat, x, () => undefined)).toBeNull();
    expect(candleShape(flat, () => NaN, y)).toBeNull();
  }
});
it.each(["1m", "5m"] as const)(
  "fits both ends and all extremes in each %s window",
  (interval) => {
    const all = decode(
      symbol,
      interval,
      JSON.stringify(historyRows(symbol, interval, 42, 0, 120)),
    );
    for (const n of [24, 120]) {
      const rows = all.slice(-n),
        d = candleDomains(rows);
      if (!d) throw Error("Missing domains");
      const project = (t: number) => (240 * (t - d.x[0])) / (d.x[1] - d.x[0]);
      for (const row of rows) {
        const bar = candleShape(row, project, y);
        if (!bar) throw Error("Missing candle");
        expect(bar.center - bar.width / 2).toBeGreaterThan(0);
        expect(bar.center + bar.width / 2).toBeLessThan(240);
        expect(d.y[0]).toBeLessThan(Number(row.low));
        expect(d.y[1]).toBeGreaterThan(Number(row.high));
      }
    }
  },
);
it("updates an unconfirmed opening and never redraws it from a late open event", () => {
  const rest = { ...base, closed: null, eventMs: null };
  const revision = observation(symbol, "1m", 42, 2000);
  const final = observation(symbol, "1m", 42, 60000, true);
  expect(merge([rest], [base, revision, base])).toEqual([revision]);
  expect(
    merge([revision], [final, { ...revision, eventMs: epoch + 62000 }]),
  ).toEqual([final]);
});
