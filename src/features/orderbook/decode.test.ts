import { expect, it } from "vitest";
import { type Message, readCatalog } from "../feed/contracts";
import { decodeBook } from "./decode";

const active = { source: "binance", generation: 3, symbol: "BTCUSDT" } as const;
const catalog = readCatalog({
  symbols: ["BTC", "ETH", "OLD"].map((baseAsset) => ({
    symbol: `${baseAsset}USDT`,
    baseAsset,
    quoteAsset: "USDT",
    status: baseAsset === "OLD" ? "BREAK" : "TRADING",
  })),
});
if (!catalog) throw Error("Invalid test markets");
const data = {
  lastUpdateId: 7,
  bids: [
    ["99.99", "0.2"],
    ["100.00", "0.1"],
  ],
  asks: [
    ["100.03", "0.1"],
    ["100.01", "0.4"],
  ],
};
function message(
  patch: Record<string, unknown> = {},
  stream = "btcusdt@depth10",
): Message {
  return {
    source: "binance",
    generation: 3,
    receivedMs: 12.5,
    channel: { type: "stream" },
    text: JSON.stringify({ stream, data: { ...data, ...patch } }),
  };
}
it("sorts best first, keeps wire prices and shares the larger cumulative scale", () => {
  expect(decodeBook(message(), active, catalog)).toMatchObject({
    source: "binance",
    generation: 3,
    receivedMs: 12.5,
    market: { symbol: "BTCUSDT" },
    stream: "btcusdt@depth10",
    lastUpdateId: 7,
    window: "Top 10",
    bids: [
      { price: "100.00", quantity: "0.1", cumulative: "0.1" },
      { price: "99.99", quantity: "0.2", cumulative: "0.3" },
    ],
    asks: [
      { price: "100.01", quantity: "0.4", cumulative: "0.4" },
      { price: "100.03", quantity: "0.1", cumulative: "0.5" },
    ],
    spread: "0.01",
    scale: "0.5",
  });
});
it("replaces both sides even when one or both disappear", () => {
  for (const [bids, asks, scale] of [
    [data.bids, [], "0.3"],
    [[], data.asks, "0.5"],
    [[], [], null],
  ] as const) {
    const book = decodeBook(message({ bids, asks }), active, catalog);
    expect(book).toMatchObject({ scale, spread: null });
    expect(book?.bids).toHaveLength(bids.length);
    expect(book?.asks).toHaveLength(asks.length);
  }
});
it("keeps 46 fractional places, safe ID and a carry beyond input length", () => {
  const unit = `0.${"0".repeat(45)}1`;
  const huge = "9".repeat(48);
  const book = decodeBook(
    message({
      lastUpdateId: Number.MAX_SAFE_INTEGER,
      bids: [
        ["1", huge],
        ["0.9", "1"],
      ],
      asks: [[unit.replace(/^0/, "1"), unit]],
    }),
    active,
    catalog,
  );
  expect(book).toMatchObject({
    spread: unit,
    scale: `1${"0".repeat(48)}`,
    lastUpdateId: Number.MAX_SAFE_INTEGER,
  });
});
it.each([
  { lastUpdateId: 9007199254740992 },
  { lastUpdateId: -1 },
  { lastUpdateId: 0.5 },
  { lastUpdateId: "1" },
  { bids: null },
  { asks: undefined },
  { bids: [[1, "1"]] },
  { bids: [["1"]] },
  { asks: [["110", "1", "2"]] },
  { bids: [["1", "0"]] },
  { bids: [["0.0", "1"]] },
  { asks: [["101", "-1"]] },
  { asks: [["1e2", "1"]] },
  { bids: [["1", "1".repeat(49)]] },
  {
    bids: [
      ["01.0", "1"],
      ["1.00", "2"],
    ],
  },
  {
    asks: [
      ["102", "1"],
      ["102.00", "2"],
    ],
  },
  { asks: [["100.0", "2"]] },
  { bids: [["101", "1"]] },
  { bids: Array.from({ length: 11 }, (_, i) => [String(i + 1), "1"]) },
  { asks: Array.from({ length: 11 }, (_, i) => [String(101 + i), "1"]) },
])("rejects the entire invalid snapshot %j", (patch) => {
  expect(decodeBook(message(patch), active, catalog)).toBeNull();
});
it("rejects malformed, wrong-channel and obsolete messages", () => {
  for (const patch of [
    { text: "{" },
    { text: JSON.stringify(data) },
    { text: " ".repeat(8192) + message().text },
    { channel: { type: "snapshot" } },
    { source: "demo" },
    { generation: 2 },
    { receivedMs: -1 },
    { receivedMs: NaN },
  ] as const) {
    expect(decodeBook({ ...message(), ...patch }, active, catalog)).toBeNull();
  }
  for (const stream of [
    "btcusdt@depth5",
    "btcusdt@depth10@100ms",
    "BTCUSDT@depth10",
    "ethusdt@depth10",
  ]) {
    expect(decodeBook(message({}, stream), active, catalog)).toBeNull();
  }
});
it("binds the envelope to the current active market, not an inner symbol", () => {
  const next = { ...active, symbol: "ETHUSDT" };
  expect(decodeBook(message({ symbol: "ETHUSDT" }), next, catalog)).toBeNull();
  expect(
    decodeBook(message({}, "ethusdt@depth10"), next, catalog)?.market.symbol,
  ).toBe("ETHUSDT");
  for (const symbol of ["OLDUSDT", "MISSINGUSDT"]) {
    expect(
      decodeBook(
        message({}, `${symbol.toLowerCase()}@depth10`),
        { ...active, symbol },
        catalog,
      ),
    ).toBeNull();
  }
});
