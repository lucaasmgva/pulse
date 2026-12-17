import { expect, it } from "vitest";
import { GET } from "../../app/api/klines/route";
import { cap, decode, gapBefore, merge } from "./candles";
import { historyRows, observation } from "./fixture";

const symbol = "DEMO14USDT";
const url =
  "http://localhost/api/klines?symbol=DEMO14USDT&seed=42&interval=1m&limit=120&cursor=0";
it("rejects unknown markets, extra and repeated parameters, bad intervals and bounds", () => {
  for (const input of [
    `${url}&limit=5`,
    `${url}&host=other`,
    url.replace("14", "301"),
    url.replace("1m", "3m"),
    url.replace("120", "121"),
    url.replace("120", "0"),
    url.replace("42", "-1"),
    url.replace("cursor=0", "cursor=1.5"),
  ])
    expect(GET(new Request(input)).status).toBe(400);
});
it.each(["1m", "5m"] as const)(
  "limits %s history and retains the newest candle across late REST",
  async (interval) => {
    const response = GET(new Request(url.replace("1m", interval)));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const past = decode(
      symbol,
      interval,
      JSON.stringify((await response.json()).rows),
    ).map((c) => ({ ...c, closed: true }));
    const a = observation(symbol, interval, 42, 0),
      b = observation(symbol, interval, 42, 2000);
    expect(past.at(-1)?.close).toBe(a.open);
    const current = merge([a], [b, b, a]);
    expect(current).toEqual([b]);
    const result = merge(current, past);
    expect(result).toHaveLength(cap);
    expect(result.at(-1)).toEqual(b);
    expect(merge(result, past)).toEqual(result);
    expect(merge(result, [{ ...b, close: "999" }])).toEqual(result);
    expect(
      merge(result, [observation("DEMO2USDT", interval, 42, 4000)]),
    ).toEqual(result);
  },
);
it("never reopens finalized candles or combines intervals, and identifies gaps", () => {
  const closed = observation(symbol, "1m", 42, 60000, true);
  const next = observation(symbol, "1m", 42, 120000);
  const pair = merge(
    [closed],
    [
      observation(symbol, "1m", 42, 58000),
      observation(symbol, "5m", 42, 300000),
      next,
    ],
  );
  expect(pair).toEqual([closed, next]);
  expect(gapBefore(pair, 1)).toBe(true);
  const repaired = merge(pair, [observation(symbol, "1m", 42, 120000, true)]);
  expect(repaired.some((_, i) => gapBefore(repaired, i))).toBe(false);
});
it("aggregates identical deterministic observations at both resolutions", () => {
  const minutes = decode(
    symbol,
    "1m",
    JSON.stringify(historyRows(symbol, "1m", 42, 5, 5)),
  );
  const five = observation(symbol, "5m", 42, 300000, true);
  expect(five.close).toBe(minutes[4].close);
  expect(Number(five.high)).toBe(
    Math.max(...minutes.map((r) => Number(r.high))),
  );
  expect(five.open).toBe(minutes[0].open);
  expect(() => decode(symbol, "1m", "not json")).toThrow();
});
