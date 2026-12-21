import { expect, test } from "vitest";
import { demoData } from "../feed/dashboard-data";
import { change, filterPairs, parseScreen, screenUrl } from "./screen";

test("invalid, duplicate and excessively long values are bounded", () => {
  const state = parseScreen(
    new URLSearchParams(`move=up&move=up&q=${"z".repeat(99)}&sort=bad&dir=bad`),
  );
  expect(state).toEqual({
    move: "all",
    q: "z".repeat(48),
    sort: null,
    desc: false,
  });
  const url = screenUrl("https://example.org/?x=5&q=a&q=b&move=bad#section", {
    ...state,
    q: "A/B",
  });
  expect(url).toBe("https://example.org/?x=5&q=A%2FB#section");
});
test("explicit pair order survives sharing, including legacy descending links", () => {
  const state = parseScreen(new URLSearchParams("q=SOL&sort=pair"));
  expect(screenUrl("https://example.org/", state)).toBe(
    "https://example.org/?q=SOL&sort=pair",
  );
  expect(parseScreen(new URLSearchParams("dir=desc"))).toMatchObject({
    sort: "pair",
    desc: true,
  });
});
test("ranks pair, base, prefix and substring with deterministic ties", () => {
  const rows = ["BNSOL", "SOLX", "SOL", "ASOL", "SOLUSDT", "币1"].map(
    (baseAsset) => ({
      pair: {
        symbol: `${baseAsset}USDT`,
        baseAsset,
        quoteAsset: "USDT",
        status: "TRADING",
      },
      price: undefined,
      change: undefined,
    }),
  );
  const bases = (q: string) =>
    filterPairs(rows, q, "all").map((r) => r.pair.baseAsset);
  expect(bases("SOL")).toEqual(["SOL", "SOLUSDT", "SOLX", "ASOL", "BNSOL"]);
  rows.reverse();
  for (const q of [
    "SOLUSDT",
    " sol / USDT ",
    "Sol-usdt",
    "sol_usdt",
    "SOL.USDT",
  ])
    expect(bases(q)).toEqual(["SOL", "SOLUSDT", "ASOL", "BNSOL"]);
  expect(bases("币1 / usdt")).toEqual(["币1"]);
  expect(bases("sol!usdt")).toEqual([]);
  expect(filterPairs(rows, " / ", "all")).toEqual(rows);
});
test("catalog remains searchable without any price", () => {
  const rows = demoData("burst", false).catalog.map((pair) => ({
    pair,
    price: undefined,
    change: undefined,
  }));
  expect(filterPairs(rows, "", "all")).toEqual(rows);
  expect(filterPairs(rows, "Demo300 / usdt", "all")).toEqual([rows[299]]);
  expect(filterPairs(rows, "", "down")).toEqual([]);
});
test("movement uses unrounded values and excludes zero or missing references", () => {
  const rows = demoData("calm", false)
    .catalog.slice(0, 4)
    .map((pair, i) => ({
      pair,
      price: undefined,
      change: change("100", ["100.0001", "99", "100"][i]),
    }));
  expect(change("0", "10")).toBeUndefined();
  expect(filterPairs(rows, "", "up")).toEqual([rows[0]]);
  expect(filterPairs(rows, "", "down")).toEqual([rows[1]]);
});
