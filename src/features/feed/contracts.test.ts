import { expect, it } from "vitest";
import { type Message, normalize, readCatalog } from "./contracts";

const origin = { source: "binance", generation: 3 } as const;
const pair = {
  symbol: "BNBBTC",
  baseAsset: "BNB",
  quoteAsset: "BTC",
  status: "TRADING",
};
const catalog = readCatalog({
  symbols: [
    pair,
    { ...pair, symbol: "旧BTC", baseAsset: "旧" },
    { ...pair, symbol: "ABTC", baseAsset: "A", status: "BREAK" },
  ],
});
if (!catalog) throw new Error("Invalid fixture");
const tick = {
  e: "24hrMiniTicker",
  s: pair.symbol,
  E: 120001,
  c: "99",
  o: "98",
  h: "105",
  l: "95",
  v: "10",
  q: "990",
};
const candle = {
  e: "kline",
  s: pair.symbol,
  E: 120002,
  k: {
    s: pair.symbol,
    i: "1m",
    t: 120000,
    T: 179999,
    x: false,
    c: "101",
    o: "98",
    h: "105",
    l: "95",
    v: "3",
    q: "300",
  },
};
const snapshot = {
  symbol: pair.symbol,
  lastPrice: "101",
  openTime: 0,
  closeTime: 86400000,
  openPrice: "98",
  highPrice: "105",
  lowPrice: "95",
  volume: "10",
  quoteVolume: "990",
};
function message(
  body: unknown,
  channel: Message["channel"] = { type: "stream" },
): Message {
  return { ...origin, receivedMs: 15, channel, text: JSON.stringify(body) };
}
const stream = (data: unknown, name = "!miniTicker@arr") =>
  message({ stream: name, data });
const decode = (input: Message) => normalize(input, origin, catalog);

it("fails closed on missing, empty, malformed or ambiguous catalogs", () => {
  for (const symbols of [
    undefined,
    [],
    [pair, pair],
    [{ ...pair, baseAsset: "" }],
  ])
    expect(readCatalog({ symbols })).toBeNull();
});
it("retains native units, exact decimals and item positions across mixed validity", () => {
  const batch = decode(
    stream([
      { ...tick, c: "0.12345678912345678900", l: "0.1" },
      null,
      { ...tick, s: "UNKNOWN" },
      { ...tick, s: "ABTC" },
      { ...tick, s: "旧BTC" },
    ]),
  );
  expect(batch).toMatchObject({
    ...origin,
    receivedMs: 15,
    items: [
      {
        index: 0,
        event: {
          market: pair,
          close: "0.12345678912345678900",
          baseVolume: "10",
          quoteVolume: "990",
        },
      },
      { index: 1, error: "invalid" },
      { index: 2, error: "unknown-symbol" },
      { index: 3, error: "inactive" },
      { index: 4, event: { market: { symbol: "旧BTC" } } },
    ],
  });
});
it.each(["", " ", "0", "-1", "NaN", "Infinity", "1e309", "1.2.3", null, 42])(
  "rejects invalid close %j",
  (c) => {
    expect(decode(stream([{ ...tick, c }])).items).toEqual([
      { index: 0, error: "invalid" },
    ]);
  },
);
it("separates empty batches, control traffic, malformed JSON and oversized arrays", () => {
  const empty = decode(stream([]));
  expect(empty.items).toEqual([]);
  expect(empty.error).toBeUndefined();
  for (const input of [
    { ...stream([]), text: "{" },
    stream(tick),
    stream([tick], "bnbbtc@miniTicker"),
    stream({ e: "serverShutdown" }, "!serverShutdown"),
    message(null),
  ])
    expect(decode(input).error).toBe("invalid-message");
  expect(decode(stream(Array(10001).fill(null))).error).toBe("limit");
  expect(decode({ ...stream([]), text: " ".repeat(4000001) }).error).toBe(
    "limit",
  );
});
it("does not mutate the catalog or admit unknown keys under repetition", () => {
  const rows = Array.from({ length: 1000 }, (_, i) =>
    i % 2 ? tick : { ...tick, s: `X${i}` },
  );
  const batch = decode(stream(rows));
  expect(batch.items.filter((x) => "event" in x)).toHaveLength(500);
  expect(catalog.size).toBe(3);
});
it("retains ties, repeats and delayed observations without asserting a global order", () => {
  const data = [tick, tick, { ...tick, c: "101" }, { ...tick, E: 110000 }];
  expect(decode(stream(data)).items).toMatchObject(
    data.map(({ E, c }, index) => ({ index, event: { close: c, eventMs: E } })),
  );
  expect(decode(stream(tick, "bnbbtc@miniTicker")).items[0]).toMatchObject({
    event: { kind: "price" },
  });
  expect(decode(stream(tick, "ethbtc@miniTicker")).items[0]).toMatchObject({
    error: "stream-mismatch",
  });
});
it("drops abandoned generations and sources before parsing", () => {
  for (const stale of [
    { ...origin, generation: 2 },
    { ...origin, source: "demo" as const },
  ])
    expect(decode({ ...stream([tick]), ...stale, text: "{" })).toMatchObject({
      error: "obsolete",
      items: [],
    });
});
it("distinguishes updates and closes for a single UTC candle key", () => {
  for (const x of [false, true]) {
    const batch = decode(
      stream({ ...candle, k: { ...candle.k, x } }, "bnbbtc@kline_1m"),
    );
    expect(batch.items[0]).toMatchObject({
      event: {
        kind: "candle",
        market: pair,
        interval: "1m",
        openMs: 120000,
        closeMs: 179999,
        closed: x,
        close: "101",
      },
    });
  }
  for (const patch of [
    { i: "5m" },
    { t: 120001 },
    { T: 0 },
    { s: "ABTC" },
    { x: 1 },
  ])
    expect(
      decode(
        stream({ ...candle, k: { ...candle.k, ...patch } }, "bnbbtc@kline_1m"),
      ).items[0],
    ).toHaveProperty("error");
});
it.each([
  { l: "99" },
  { h: "100" },
  { c: "105.000000000000000001" },
  { o: "94.999999999999999999" },
])("rejects out-of-range OHLC in history and stream: %j", (patch) => {
  const k = { ...candle.k, ...patch };
  const history = message(
    [[k.t, k.o, k.h, k.l, k.c, k.v, k.T, k.q, 1, "0", "0", "0"]],
    { type: "history", symbol: pair.symbol, interval: "1m" },
  );
  for (const input of [history, stream({ ...candle, k }, "bnbbtc@kline_1m")])
    expect(decode(input).items).toEqual([{ index: 0, error: "invalid" }]);
});
it("isolates canonical prices with and without chart traffic", () => {
  const first = stream([tick]);
  const second = stream([
    { ...tick, E: 120003 },
    { ...tick, E: 120004, c: "101" },
  ]);
  const chart = [
    stream(candle, "bnbbtc@kline_1m"),
    message(
      [
        [
          60000,
          "98",
          "105",
          "95",
          "101",
          "3",
          119999,
          "300",
          3,
          "1",
          "98",
          "0",
        ],
      ],
      { type: "history", symbol: pair.symbol, interval: "1m" },
    ),
    message(snapshot, { type: "snapshot" }),
  ];
  expect(chart.map((m) => decode(m).items[0])).toMatchObject([
    { event: { kind: "candle" } },
    { event: { kind: "candle", closed: null } },
    { event: { kind: "snapshot", close: "101" } },
  ]);
  for (const messages of [
    [first, second],
    [first, ...chart, second],
  ]) {
    const prices = messages
      .map(decode)
      .flatMap((b) =>
        b.items.flatMap((item) =>
          "event" in item && item.event.kind === "price"
            ? [[item.event.eventMs, item.event.close]]
            : [],
        ),
      );
    expect(prices).toEqual([
      [120001, "99"],
      [120003, "99"],
      [120004, "101"],
    ]);
  }
});
