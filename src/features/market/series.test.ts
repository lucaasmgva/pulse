import { expect, it } from "vitest";
import {
  append,
  change,
  formatPrice,
  geometry,
  limit,
  sessionLabel,
} from "./series";

it("labels only the displayed session window and retains history failures", () => {
  expect(sessionLabel(0, false)).toBe("Waiting for samples");
  expect(sessionLabel(1, false)).toBe("1 session sample");
  expect(sessionLabel(15, false)).toBe("15 session samples");
  expect(sessionLabel(limit, false)).toBe("60 session samples");
  expect(sessionLabel(limit + 1, false)).toBe("60 session samples");
  expect(sessionLabel(15, true)).toBe(
    "History unavailable · 15 session samples",
  );
});

it("preserves small quotes and formats native magnitudes without a dollar sign", () => {
  expect(formatPrice(0.00000000123)).toBe("0.00000000123");
  expect(formatPrice(12345.5)).toBe("12,345.50");
  expect(formatPrice(Infinity)).toBe("Unavailable");
});
it("uses the rolling open and keeps tiny changes distinct from flat", () => {
  expect(change(100, 104)).toEqual({ label: "+4.00%", direction: "up" });
  expect(change(100, 96)).toEqual({ label: "-4.00%", direction: "down" });
  expect(change(100, 100)).toEqual({ label: "0.00%", direction: "flat" });
  expect(change(100, 100.0001)?.label).toBe("+<0.01%");
  expect(change(0, 10)).toBeNull();
});
it("rejects insufficient or broken series and centers flat quotes", () => {
  for (const input of [[], [1], [1, NaN], [0, 2]])
    expect(geometry(input)).toBeNull();
  expect(geometry([7, 7])?.points).toBe("4.00,40.00 316.00,40.00");
  expect(geometry([5, 3, 4])).toMatchObject({
    points: "4.00,6.00 160.00,74.00 316.00,40.00",
    trend: "Down",
    low: 3,
    high: 5,
  });
});
it("bounds immutable observations, retaining repeated prices and references on rejection", () => {
  const before = Object.freeze(Array.from({ length: limit }, (_, i) => i + 1));
  expect(append(before, NaN)).toBe(before);
  const after = append(before, 60);
  expect(after).toHaveLength(60);
  expect(after[0]).toBe(2);
  expect(before[0]).toBe(1);
  expect(Object.isFrozen(after)).toBe(true);
  expect(geometry([...before, 61])?.low).toBe(2);
});
it("snaps to displayed observations including padded ends after rollover", () => {
  const graph = geometry(Array.from({ length: limit + 1 }, (_, i) => i + 1));
  if (!graph) throw Error("Missing graph");
  expect(graph.position(graph.nearest(-1))).toEqual({ value: 2, x: 4, y: 74 });
  expect(graph.position(graph.nearest(1.1))).toEqual({
    value: 61,
    x: 316,
    y: 6,
  });
  expect(geometry([2, 7, 3])?.nearest(0.51)).toBe(1);
});
