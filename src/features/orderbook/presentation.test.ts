import { expect, it } from "vitest";
import { readCatalog } from "../feed/contracts";
import { createDemo } from "../feed/demo";
import { displayDecimal } from "../market/series";
import { demoBook } from "./demo";
import { bookLayout, depthWidth, visibleBook } from "./presentation";

const active = { symbol: "DEMO1USDT", source: "demo", generation: 1 } as const;
const catalog = readCatalog(
  createDemo({ profile: "calm", seed: 42, durationMs: 1000, generation: 1 })
    .catalog,
);
if (!catalog) throw Error("Invalid test catalog");
const book = demoBook(
  {
    ...active,
    seed: 42,
    reference: "100",
    elapsedMs: 0,
    receivedMs: 0,
    paused: false,
    connected: true,
  },
  catalog,
);
if (!book) throw Error("Invalid test book");

it("sizes the three columns from visible digits, not exchange padding", () => {
  const padded = {
    ...book,
    bids: [
      {
        price: "48542.39000000",
        quantity: "0.00022000",
        cumulative: "0.00022",
      },
    ],
    asks: [
      {
        price: "48543.39000000",
        quantity: "9.55806000",
        cumulative: "9.55806",
      },
    ],
  };
  expect(bookLayout(padded, 296, false)).toBe("columns");
  expect(bookLayout(padded, 296, true)).toBe("columns");
  expect(padded.bids[0].price).toBe("48542.39000000");
});
it("keeps price cents and all significant digits without padding quantities", () => {
  expect(displayDecimal("48542.39000000", 2)).toBe("48,542.39");
  expect(displayDecimal("1539.50000000", 2)).toBe("1,539.50");
  expect(displayDecimal("0.00022000")).toBe("0.00022");
  expect(displayDecimal("9.55806000")).toBe("9.55806");
  expect(displayDecimal("100.0000")).toBe("100");
  expect(displayDecimal("00000000.00000011", 2)).toBe("0.00000011");
  expect(displayDecimal("0.00000012", 2)).toBe("0.00000012");
  expect(displayDecimal("12345678901234567890.123456789000")).toBe(
    "12,345,678,901,234,567,890.123456789",
  );
  expect(displayDecimal("100.000000000000000001", 2)).toBe(
    "100.000000000000000001",
  );
});
it("scales all quantities against one maximum, including empty and tiny ranges", () => {
  expect(
    ["0.1", "0.3", "0.4", "0.5"].map((value) => depthWidth(value, "0.5")),
  ).toEqual([20, 60, 80, 100]);
  expect(depthWidth("1", null)).toBe(0);
  expect(depthWidth("1", "0")).toBe(0);
  expect(depthWidth("2", "1")).toBe(100);
  expect(
    depthWidth("0.00000000000000000001", "0.00000000000000000002"),
  ).toBeCloseTo(50);
});
it("reserves four columns only for a compact panel with enough room", () => {
  expect(bookLayout(book, 399, true)).toBe("columns");
  expect(bookLayout(book, 400, true)).toBe("mirror");
  expect(bookLayout(book, 640, false)).toBe("columns");
  expect(bookLayout(book, 260, true)).toBe("stack");
  const long = {
    ...book,
    bids: [{ ...book.bids[0], price: "100.000000000000000001" }],
  };
  expect(bookLayout(long, 500, true)).toBe("stack");
});
it("retains only the same snapshot identity during interruptions", () => {
  for (const phase of ["Current", "Delayed", "Disconnected"] as const) {
    expect(visibleBook(active, phase, book)).toBe(book);
    for (const change of [
      { generation: 2 },
      { source: "binance" as const },
      { symbol: "DEMO2USDT" },
    ]) {
      expect(visibleBook({ ...active, ...change }, phase, book)).toBeNull();
    }
  }
  expect(visibleBook(active, "Loading", book)).toBeNull();
  expect(visibleBook(active, "Unavailable", book)).toBeNull();
  expect(visibleBook(active, "Current")).toBeNull();
});
