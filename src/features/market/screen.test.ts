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
    sort: "pair",
    desc: false,
  });
  const url = screenUrl("https://example.org/?x=5&q=a&q=b&move=bad#section", {
    ...state,
    q: "A/B",
  });
  expect(url).toBe("https://example.org/?x=5&q=A%2FB#section");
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
