import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createLiveFeed } from "./live-feed";
import { createTransport, prices, type Socket } from "./transport";

const pair = {
  symbol: "ABTC",
  baseAsset: "A",
  quoteAsset: "BTC",
  status: "TRADING",
};
const catalog = new Map([
  [pair.symbol, pair],
  ["BBTC", { ...pair, symbol: "BBTC", baseAsset: "B" }],
]);
class FakeSocket implements Socket {
  onopen: Socket["onopen"] = null;
  onerror: Socket["onerror"] = null;
  onclose: Socket["onclose"] = null;
  onmessage: Socket["onmessage"] = null;
  send = vi.fn((text: string) => {
    this.commands.push(JSON.parse(text));
  });
  close = vi.fn();
  commands: { id: number; method: string; params?: string[] }[] = [];
  open() {
    this.onopen?.call(new EventTarget(), new Event("open"));
  }
  emit(body: unknown) {
    this.onmessage?.call(
      new EventTarget(),
      new MessageEvent("message", { data: JSON.stringify(body) }),
    );
  }
  ack(result: unknown = [prices]) {
    this.emit({ id: this.commands.at(-1)?.id, result });
  }
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(120000);
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});
function setup() {
  const sockets: FakeSocket[] = [];
  const onActive = vi.fn(),
    onMessage = vi.fn(),
    onGap = vi.fn();
  const transport = createTransport({
    catalog,
    now: () => Date.now(),
    dial: () => {
      const s = new FakeSocket();
      sockets.push(s);
      return s;
    },
    random: () => 0,
    onActive,
    onMessage,
    onGap,
    onGeneration: vi.fn(),
  });
  return { transport, sockets, onActive, onMessage, onGap };
}
it("coalesces Strict Mode setup-cleanup-setup, confirms coverage and releases timers", () => {
  const { transport, sockets, onActive } = setup();
  transport.start()();
  transport.start();
  transport.start();
  vi.advanceTimersByTime(0);
  expect(sockets).toHaveLength(1);
  const [s] = sockets;
  s.open();
  expect(onActive).not.toHaveBeenCalled();
  expect(s.commands).toEqual([{ method: "LIST_SUBSCRIPTIONS", id: 1 }]);
  s.emit({ id: 55, result: [prices] });
  expect(transport.state().confirmed).toBe(false);
  s.ack();
  expect(onActive).toHaveBeenCalledWith(prices, 1);
  transport.stop();
  transport.stop();
  expect(s.close).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
it("serializes chart changes, discards stale candle traffic and keeps prices independent", () => {
  const { transport, sockets, onMessage, onActive } = setup();
  transport.start();
  vi.advanceTimersByTime(0);
  const [s] = sockets;
  s.open();
  s.ack();
  transport.chart("ABTC");
  vi.advanceTimersByTime(400);
  transport.chart("BBTC");
  s.ack(null);
  s.emit({ stream: "abtc@kline_1m", data: {} });
  s.emit({ stream: prices, data: [] });
  expect(onMessage).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(400);
  s.ack(null);
  vi.advanceTimersByTime(400);
  s.ack(null);
  expect(s.commands.slice(1)).toEqual([
    { id: 2, method: "SUBSCRIBE", params: ["abtc@kline_1m"] },
    { id: 3, method: "UNSUBSCRIBE", params: ["abtc@kline_1m"] },
    { id: 4, method: "SUBSCRIBE", params: ["bbtc@kline_1m"] },
  ]);
  expect(onActive.mock.calls).toEqual([
    [prices, 1],
    ["bbtc@kline_1m", 1],
  ]);
  expect(() => transport.chart("UNKNOWN")).toThrow();
  transport.chart("BBTC", "5m");
  vi.advanceTimersByTime(400);
  s.ack(null);
  vi.advanceTimersByTime(400);
  s.ack(null);
  expect(s.commands.at(-1)?.params).toEqual(["bbtc@kline_5m"]);
  s.emit({ stream: "bbtc@kline_1m", data: {} });
  expect(onMessage).toHaveBeenCalledTimes(1);
  transport.stop();
});
it("backs off after shutdown and ACK failure; ignores callbacks from abandoned sockets", () => {
  const { transport, sockets, onMessage } = setup();
  transport.start();
  vi.advanceTimersByTime(0);
  const [first] = sockets;
  first.open();
  first.ack();
  const late = first.onmessage;
  first.emit({ stream: "!serverShutdown", data: { e: "serverShutdown" } });
  expect(transport.state().status).toBe("reconnecting");
  vi.advanceTimersByTime(999);
  expect(sockets).toHaveLength(1);
  vi.advanceTimersByTime(1);
  sockets[1].open();
  sockets[1].ack([]);
  vi.advanceTimersByTime(1999);
  expect(sockets).toHaveLength(2);
  vi.advanceTimersByTime(1);
  sockets[2].open();
  late?.call(
    new EventTarget(),
    new MessageEvent("message", {
      data: JSON.stringify({ stream: prices, data: [] }),
    }),
  );
  expect(onMessage).not.toHaveBeenCalled();
  expect(transport.state().generation).toBe(3);
  transport.stop();
});
it("times out the handshake and subscription; cancels pending retries", () => {
  const { transport, sockets } = setup();
  transport.start();
  vi.advanceTimersByTime(11000);
  sockets[1].open();
  vi.advanceTimersByTime(5000);
  expect(transport.state().status).toBe("reconnecting");
  transport.stop();
  vi.advanceTimersByTime(60000);
  expect(sockets).toHaveLength(2);
});
it("rotates before 24 hours and resubscribes the desired chart", () => {
  const { transport, sockets } = setup();
  transport.chart("ABTC");
  transport.start();
  vi.advanceTimersByTime(0);
  sockets[0].open();
  sockets[0].ack();
  vi.advanceTimersByTime(400);
  sockets[0].ack(null);
  vi.advanceTimersByTime(86100000 + 600);
  expect(sockets[0].close).toHaveBeenCalledOnce();
  sockets[1].open();
  sockets[1].ack();
  vi.advanceTimersByTime(400);
  expect(sockets[1].commands[1].params).toEqual(["abtc@kline_1m"]);
  transport.stop();
});

class Visibility extends EventTarget {
  hidden = false;
}
function live(comparable = true) {
  const sockets: FakeSocket[] = [];
  const visibility = new Visibility();
  const onCandle = vi.fn();
  const feed = createLiveFeed({
    catalog,
    symbols: ["ABTC", "BBTC"],
    visibility,
    now: () => Date.now(),
    random: () => 0,
    dial: () => {
      const s = new FakeSocket();
      sockets.push(s);
      return s;
    },
    limits: {
      priceMs: 800,
      priceGapMs: 1500,
      candleMs: 1800,
      candleGapMs: 2400,
    },
    originAgeMs: comparable ? (ms) => Date.now() - ms : undefined,
    onCandle,
  });
  feed.start()();
  feed.start();
  vi.advanceTimersByTime(0);
  expect(sockets).toHaveLength(1);
  const [s] = sockets;
  s.open();
  s.ack();
  feed.rule("create", {
    id: "a",
    symbol: "ABTC",
    threshold: "100",
    direction: "above",
    mode: "live",
  });
  function tick(c: string, symbol = "ABTC", age = 0) {
    sockets.at(-1)?.emit({
      stream: prices,
      data: [
        {
          e: "24hrMiniTicker",
          E: Date.now() - age,
          s: symbol,
          c,
          o: "99",
          l: "98",
          h: "105",
          q: "100",
          v: "1",
        },
      ],
    });
  }
  function candle(x = false) {
    s.emit({
      stream: "abtc@kline_1m",
      data: {
        e: "kline",
        E: Date.now(),
        s: "ABTC",
        k: {
          s: "ABTC",
          t: 120000,
          T: 179999,
          i: "1m",
          x,
          o: "99",
          l: "98",
          h: "105",
          q: "100",
          v: "1",
          c: "101",
        },
      },
    });
  }
  return {
    feed,
    sockets,
    s,
    tick,
    candle,
    onCandle,
    visibility,
    health: () => feed.health("ABTC"),
  };
}
it("distinguishes a recent receipt from event expiry and broken continuity", () => {
  const { feed, tick, health, s } = live();
  expect(health().feedFreshness).toBe("unknown");
  tick("99", "ABTC", 700);
  vi.advanceTimersByTime(100);
  expect(health()).toMatchObject({
    feedFreshness: "fresh",
    price: "fresh",
    ageMs: 100,
  });
  vi.advanceTimersByTime(1);
  expect(health()).toMatchObject({
    feedFreshness: "stale",
    price: "stale",
    ageMs: 101,
    priceSilent: false,
  });
  tick("101", "ABTC", 1200);
  expect(feed.view.select("ABTC")(feed.view.getState())?.close).toBe("99");
  tick("99", "BBTC");
  expect(health()).toMatchObject({ feedFreshness: "fresh", price: "stale" });
  tick("99");
  s.onerror?.(new Event("error"));
  expect(health()).toMatchObject({
    feedFreshness: "unknown",
    price: "stale",
    ageMs: 0,
  });
  expect(feed.alerts()[0].state).toBe("pending");
  feed.dispose();
});
it("does not treat an open socket or unknown source age as a fresh price", () => {
  const { feed, health, tick } = live(false);
  expect(health()).toMatchObject({
    status: "connected",
    confirmed: true,
    price: "unknown",
  });
  tick("99");
  vi.advanceTimersByTime(1600);
  tick("101");
  expect(health()).toMatchObject({
    price: "unknown",
    priceSilent: false,
    coverageUncertain: true,
  });
  expect(feed.alerts()[0].state).toBe("pending");
  feed.dispose();
});
it("keeps the canonical alert armed through chart changes and rejects invalid activity", () => {
  const { feed, s, tick, candle, health } = live();
  tick("99");
  feed.chart("ABTC");
  vi.advanceTimersByTime(400);
  s.ack(null);
  candle();
  feed.chart("BBTC");
  vi.advanceTimersByTime(400);
  s.ack(null);
  vi.advanceTimersByTime(400);
  s.ack(null);
  candle();
  expect(feed.alerts()[0].state).toBe("armed");
  tick("101");
  expect(feed.alerts()[0]).toMatchObject({
    state: "triggered",
    trigger: { eventMs: 121200, price: "101" },
  });
  vi.advanceTimersByTime(1600);
  s.emit({ stream: prices, data: [null] });
  expect(health()).toMatchObject({
    lastMessageMs: 122800,
    lastPriceMs: 121200,
    priceSilent: true,
  });
  feed.dispose();
});
it("separates candle, price and symbol silence and guards stale arrivals", () => {
  const { feed, s, tick, candle, health, onCandle } = live();
  tick("99");
  feed.chart("ABTC");
  vi.advanceTimersByTime(400);
  s.ack(null);
  candle();
  vi.advanceTimersByTime(500);
  tick("99", "BBTC");
  expect(health()).toMatchObject({
    price: "stale",
    priceSilent: false,
    candleFreshness: "fresh",
  });
  tick("101", "ABTC", 3000);
  expect(feed.alerts()[0].state).toBe("armed");
  vi.advanceTimersByTime(1600);
  candle(true);
  candle();
  expect(onCandle).toHaveBeenCalledTimes(2);
  expect(health()).toMatchObject({
    priceSilent: true,
    candleSilent: false,
    status: "connected",
  });
  tick("101");
  expect(feed.alerts()[0].state).toBe("beyond");
  for (let i = 0; i < 3; i++) {
    vi.advanceTimersByTime(900);
    tick("99");
  }
  expect(health()).toMatchObject({
    priceSilent: false,
    candleSilent: true,
    price: "fresh",
  });
  tick("101");
  expect(feed.alerts()[0].state).toBe("triggered");
  feed.dispose();
  expect(vi.getTimerCount()).toBe(0);
});
it("preserves old values but resets the alert side on reconnect and uncertain resume", () => {
  const { feed, sockets, s, tick, health, visibility } = live();
  tick("99");
  s.onerror?.(new Event("error"));
  expect(health()).toMatchObject({ price: "stale", status: "reconnecting" });
  expect(feed.view.select("ABTC")(feed.view.getState())?.close).toBe("99");
  vi.advanceTimersByTime(1000);
  sockets[1].open();
  sockets[1].ack();
  tick("101");
  expect(feed.alerts()[0].state).toBe("beyond");
  tick("99");
  visibility.dispatchEvent(new Event("freeze"));
  tick("101");
  visibility.dispatchEvent(new Event("resume"));
  vi.advanceTimersByTime(400);
  sockets[2].open();
  sockets[2].ack();
  tick("101");
  expect(feed.alerts()[0].state).toBe("beyond");
  tick("99");
  tick("101");
  expect(feed.alerts()[0]).toMatchObject({
    state: "triggered",
    trigger: { generation: 3 },
  });
  feed.dispose();
  expect(vi.getTimerCount()).toBe(0);
});
