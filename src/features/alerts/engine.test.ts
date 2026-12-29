import { expect, it } from "vitest";
import { type Catalog, type Message, normalize } from "../feed/contracts";
import {
  alertLimit,
  type Book,
  configure,
  createBook,
  interrupt,
  type Observation,
  observe,
  restoreAlerts,
} from "./engine";

const market = {
  symbol: "ETHBTC",
  baseAsset: "ETH",
  quoteAsset: "BTC",
  status: "TRADING",
};
const other = { ...market, symbol: "BNBBTC", baseAsset: "BNB" };
const catalog: Catalog = new Map([
  [market.symbol, market],
  [other.symbol, other],
]);
const origin = { source: "demo", generation: 1 } as const;
const rule = {
  id: "a",
  symbol: market.symbol,
  mode: "demo",
  direction: "above",
  threshold: "100",
};
function price(close: string, patch: Partial<Observation> = {}): Observation {
  return {
    ...origin,
    accepted: true,
    freshness: "fresh",
    continuity: "continuous",
    event: {
      kind: "price",
      market,
      close,
      eventMs: 123,
      open: "99",
      high: "110",
      low: "90",
      baseVolume: "1",
      quoteVolume: "99",
    },
    ...patch,
  };
}
function start(reference?: Observation, changes: Partial<typeof rule> = {}) {
  return configure(
    createBook(origin),
    catalog,
    "create",
    { ...rule, ...changes },
    reference,
  );
}
const armed = start(price("99"));
const fired = observe(armed, price("101")).book;

it("ignores suspended rules across gaps and resumes only from a new baseline", () => {
  const book = {
    ...createBook(origin),
    alerts: restoreAlerts(armed.alerts, "demo", new Map()),
  };
  expect(observe(interrupt(book), price("99")).book).toEqual(book);
  expect(observe(book, price("101", { continuity: "gap" })).book).toEqual(book);
  expect(() => configure(book, new Map(), "rearm", "a")).toThrow();
  expect(() => configure(book, catalog, "edit", rule)).toThrow();
  const changed = new Map([[market.symbol, { ...market, quoteAsset: "USD" }]]);
  expect(() => configure(book, changed, "rearm", "a")).toThrow();
  const resumed = configure(book, catalog, "rearm", "a", price("99"));
  expect(resumed.alerts[0].state).toBe("pending");
  const first = observe(resumed, price("101"));
  expect(first.triggers).toEqual([]);
  const returned = observe(first.book, price("99"));
  const crossed = observe(returned.book, price("101"));
  expect(crossed.triggers).toHaveLength(1);
  expect(observe(crossed.book, price("101")).triggers).toEqual([]);
});

it.each([
  ["above", "99", "100.00"],
  ["below", "101", "100"],
  ["above", "99.999999999999999999", "100"],
  ["below", "100.000000000000000001", "0100.0"],
])("uses inclusive exact %s from %s to %s", (direction, initial, hit) => {
  const pending = start(undefined, { direction });
  expect(pending.alerts[0].state).toBe("pending");
  const first = observe(pending, price(hit));
  expect(first.triggers).toEqual([]);
  expect(first.book.alerts[0].state).toBe("beyond");
  const back = observe(first.book, price(initial));
  expect(back.book.alerts[0].state).toBe("armed");
  expect(back.triggers).toEqual([]);
  const result = observe(back.book, price(hit));
  expect(result.triggers).toEqual([
    { ...origin, id: "a", price: hit, eventMs: 123 },
  ]);
  expect(result.book.alerts[0]).toMatchObject({
    state: "triggered",
    quoteAsset: "BTC",
    trigger: result.triggers[0],
  });
  expect(observe(result.book, price(hit))).toEqual({
    book: result.book,
    triggers: [],
  });
});

it("compares fractional thresholds beyond Number precision", () => {
  const book = start(price("1.000000000000000001"), {
    threshold: "1.000000000000000002",
  });
  expect(observe(book, price("1.000000000000000002")).triggers).toHaveLength(1);
});

it("accepts 50 rules and rejects the next creation without blocking edits", () => {
  expect(alertLimit).toBe(50);
  let book = createBook(origin);
  for (let i = 0; i < alertLimit; i++)
    book = configure(book, catalog, "create", { ...rule, id: `rule-${i}` });
  expect(() => configure(book, catalog, "create", rule)).toThrow();
  expect(
    configure(book, catalog, "edit", {
      ...rule,
      id: "rule-0",
      threshold: "101",
    }).alerts,
  ).toHaveLength(50);
});
it("rejects invalid rules, duplicate IDs and excess entries", () => {
  for (const patch of [
    { id: " " },
    { mode: "test" },
    { direction: "up" },
    { symbol: "UNKNOWN" },
    ...["0", "-1", "Infinity", "NaN", "1e2", 1, undefined].map((threshold) => ({
      threshold,
    })),
  ]) {
    expect(() =>
      configure(createBook(origin), catalog, "create", { ...rule, ...patch }),
    ).toThrow();
  }
  expect(() => configure(armed, catalog, "create", rule)).toThrow();
  const full = configure(createBook(origin, 1), catalog, "create", rule);
  expect(() =>
    configure(full, catalog, "create", { ...rule, id: "b" }),
  ).toThrow();
  expect(() =>
    configure(full, catalog, "edit", { ...rule, id: "b" }),
  ).toThrow();
  expect(() => configure(full, catalog, "rearm", "b")).toThrow();
});

it("uses the logical reference before publication on create, edit and explicit rearm", () => {
  const latest = price("101");
  for (const book of [
    start(latest),
    configure(fired, catalog, "edit", { ...rule, threshold: "100.5" }, latest),
    configure(fired, catalog, "rearm", "a", latest),
  ]) {
    expect(book.alerts[0].state).toBe("beyond");
    expect(book.alerts[0]).not.toHaveProperty("trigger");
    expect(observe(book, latest).triggers).toEqual([]);
    const back = observe(book, price("99")).book;
    expect(observe(back, latest).triggers).toHaveLength(1);
  }
  expect(fired.alerts[0].state).toBe("triggered");
  expect(configure(fired, catalog, "rearm", "a").alerts[0].state).toBe(
    "pending",
  );
});

it("ignores stale arrivals, unknown freshness, rejected duplicates, other keys and obsolete inputs", () => {
  for (const patch of [
    { freshness: "stale" },
    { freshness: "unknown" },
    { accepted: false },
    { generation: 0, continuity: "gap" },
    { source: "binance" },
    { event: { ...price("101").event, market: other } },
  ] satisfies Partial<Observation>[]) {
    const input = price("101", patch);
    expect(observe(armed, input).book).toBe(armed);
    expect(start(input).alerts[0].state).toBe("pending");
  }
  expect(observe(armed, price("101")).triggers).toHaveLength(1);
});

it("resets both sides on disconnect, suspension or restore but preserves recorded triggers", () => {
  for (const book of [armed, start(price("101"))]) {
    const reset = interrupt(book);
    expect(reset.alerts[0].state).toBe("pending");
    expect(observe(reset, price("101")).triggers).toEqual([]);
  }
  expect(interrupt(fired).alerts[0]).toEqual(fired.alerts[0]);
});

it("checks global silence before the next event and distinguishes isolated silence from confirmed pair loss", () => {
  const both = configure(
    armed,
    catalog,
    "create",
    { ...rule, id: "b", symbol: other.symbol },
    price("99", { event: { ...price("99").event, market: other } }),
  );
  expect(observe(both, price("101", { freshness: "stale" })).book).toBe(both);
  for (const continuity of ["gap", "pair-gap"] as const) {
    const result = observe(both, price("101", { continuity }));
    expect(result.triggers).toEqual([]);
    expect(result.book.alerts.map((a) => a.state)).toEqual([
      "beyond",
      continuity === "gap" ? "pending" : "armed",
    ]);
  }
  expect(
    observe(armed, price("101", { continuity: "gap", freshness: "stale" })).book
      .alerts[0].state,
  ).toBe("pending");
});

it("requires a new baseline on reconnect even on the same source", () => {
  const next = interrupt(armed, { ...origin, generation: 2 });
  expect(observe(next, price("99")).book).toBe(next);
  const first = observe(next, price("101", { generation: 2 }));
  expect(first.triggers).toEqual([]);
  expect(first.book.alerts[0].state).toBe("beyond");
});

it("isolates modes and generations on switch and return", () => {
  const both = configure(armed, catalog, "create", {
    ...rule,
    id: "b",
    mode: "live",
  });
  const live = { source: "binance", generation: 2 } as const;
  const switched = interrupt(both, live);
  expect(observe(switched, price("101")).book).toBe(switched);
  const next = observe(switched, price("99", live)).book;
  const result = observe(next, price("101", live));
  expect(result.triggers).toEqual([
    { ...live, id: "b", eventMs: 123, price: "101" },
  ]);
  const returned = interrupt(result.book, { ...origin, generation: 3 });
  expect(returned.alerts.map((a) => a.state)).toEqual(["pending", "triggered"]);
  expect(observe(returned, price("99")).book).toBe(returned);
});

// Simulate already accepted observations, not a transport or visual publisher.
function replay(messages: Message[]) {
  let book: Book = armed;
  let last = "99";
  const hits = [];
  for (const message of messages) {
    const batch = normalize(message, origin, catalog);
    expect(batch.error).toBeUndefined();
    for (const item of batch.items) {
      if (!("event" in item)) throw new Error(item.error);
      const result = observe(book, {
        ...origin,
        accepted: true,
        freshness: "fresh",
        continuity: "continuous",
        event: item.event,
      });
      book = result.book;
      hits.push(...result.triggers);
      if (item.event.kind === "price") last = item.event.close;
      else expect(book).toBe(armed);
    }
  }
  return { book, hits, last };
}
function message(
  body: unknown,
  channel: Message["channel"] = { type: "stream" },
): Message {
  return { ...origin, receivedMs: 1, text: JSON.stringify(body), channel };
}
const tick = {
  e: "24hrMiniTicker",
  s: market.symbol,
  E: 120001,
  c: "99",
  o: "99",
  h: "101",
  l: "99",
  v: "1",
  q: "99",
};
function packet(...prices: string[]) {
  return message({
    stream: "!miniTicker@arr",
    data: prices.map((c) => ({ ...tick, c })),
  });
}
it("fires once at 101 before returning to 99 in one or three packets with tied event times", () => {
  const single = replay([packet("99", "101", "99")]);
  expect(single).toEqual(replay([packet("99"), packet("101"), packet("99")]));
  expect(single.last).toBe("99");
  expect(single.hits).toEqual([
    { ...origin, id: "a", price: "101", eventMs: 120001 },
  ]);
  expect(single.book.alerts[0]).toMatchObject({
    state: "triggered",
    trigger: single.hits[0],
  });
});
it("preserves the same trigger across chart traffic and continuous REST resnapshot", () => {
  const chart = [
    message({
      stream: "ethbtc@kline_1m",
      data: {
        e: "kline",
        E: 120001,
        s: market.symbol,
        k: { ...tick, c: "101", i: "1m", t: 120000, T: 179999, x: false },
      },
    }),
    message(
      [
        [
          60000,
          "99",
          "101",
          "99",
          "101",
          "1",
          119999,
          "101",
          1,
          "1",
          "101",
          "0",
        ],
      ],
      { type: "history", symbol: market.symbol, interval: "1m" },
    ),
    message(
      {
        symbol: market.symbol,
        lastPrice: "101",
        openTime: 0,
        closeTime: 86400000,
        openPrice: "99",
        highPrice: "101",
        lowPrice: "99",
        volume: "1",
        quoteVolume: "101",
      },
      { type: "snapshot" },
    ),
  ];
  const plain = replay([packet("99"), packet("99", "101")]);
  expect(plain.hits).toHaveLength(1);
  expect(replay([packet("99"), ...chart, packet("99", "101")])).toEqual(plain);
});
