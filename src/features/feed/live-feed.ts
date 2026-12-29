import type { BookReading, liveBook } from "../orderbook/live";
import type { Catalog, FeedEvent } from "./contracts";
import { createMarket } from "./market";
import { reconciliation } from "./reconcile";
import { createTransport, prices, type Socket } from "./transport";

type Candle = Extract<FeedEvent, { kind: "candle" }>;
type Options = {
  rules?: Parameters<typeof createMarket>[0]["rules"];
  catalog: Catalog;
  symbols: readonly string[];
  visibility: Pick<
    Document,
    "hidden" | "addEventListener" | "removeEventListener"
  >;
  now?: () => number;
  random?: () => number;
  dial?: (url: string) => Socket;
  // Conservative estimate including clock uncertainty; never subtract unrelated clocks.
  originAgeMs?: (eventMs: number) => number | undefined;
  limits: {
    priceMs: number;
    priceGapMs: number;
    candleMs: number;
    candleGapMs: number;
  };
  onActive?: (stream: string, generation: number) => void;
  snapshot?: (signal: AbortSignal) => Promise<Response>;
  initialText?: string;
  onSync?: (count: number) => void;
  onPrice?: (symbol: string, close: string) => void;
  onPriceGap?: () => void;
  onCandle?: (event: Candle) => void;
};
type Stamp = {
  at: number;
  generation: number;
  eventMs: number;
  valid: boolean;
};

export function createLiveFeed(options: Options) {
  const { catalog, symbols, visibility, limits } = options;
  const now = options.now ?? (() => performance.now());
  for (const ms of Object.values(limits))
    if (!Number.isFinite(ms) || ms <= 0)
      throw new RangeError("Invalid cadence");
  const records = new Map<string, Stamp>();
  let priceSince: number | undefined, candleSince: number | undefined;
  let lastPrice: Stamp | undefined,
    lastCandle: (Stamp & Pick<Candle, "openMs" | "closed">) | undefined;
  let lastPriceTraffic: number | undefined,
    lastCandleTraffic: number | undefined;
  let suspect = false,
    uncertain = false;
  let currentGeneration = 0;
  let depth: ReturnType<typeof liveBook> | undefined;
  let selected: string | undefined;
  let interval: Candle["interval"] = "1m";
  let running = false,
    disposed = false;
  let timer: ReturnType<typeof setInterval> | undefined;

  function originFresh(eventMs: number, bound: number) {
    const age = options.originAgeMs?.(eventMs);
    if (age === undefined || !Number.isFinite(age) || age < 0) return "unknown";
    return age <= bound ? "fresh" : "stale";
  }
  const market = createMarket({
    rules: options.rules,
    catalog,
    symbols,
    now,
    visibility,
    manageVisibility: false,
    origin: { source: "binance", generation: 0 },
    maxAgeMs: limits.priceMs,
    silenceMs: limits.priceGapMs,
    assess(event, at) {
      const freshness = originFresh(event.eventMs, limits.priceMs);
      if (freshness !== "stale") lastPriceTraffic = at;
      return { accepted: true, freshness };
    },
    onPrice(event, at, tracked) {
      if (tracked) options.onPrice?.(event.market.symbol, event.close);
      lastPrice = {
        at,
        generation: currentGeneration,
        eventMs: event.eventMs,
        valid: true,
      };
      suspect = false;
      if (tracked) records.set(event.market.symbol, lastPrice);
    },
    onCandle(event, at) {
      if (
        event.eventMs === null ||
        event.market.symbol !== selected ||
        event.interval !== interval
      )
        return;
      const state = originFresh(event.eventMs, limits.candleMs);
      if (state === "stale") return;
      if (lastCandle && event.openMs < lastCandle.openMs) return;
      if (lastCandle && lastCandle.openMs === event.openMs && lastCandle.closed)
        return;
      lastCandleTraffic = at;
      if (state !== "fresh") return;
      lastCandle = {
        at,
        generation: currentGeneration,
        eventMs: event.eventMs,
        valid: true,
        openMs: event.openMs,
        closed: event.closed,
      };
      options.onCandle?.(event);
    },
  });
  if (options.initialText) market.seedDisplay(options.initialText);
  const sync =
    options.snapshot && reconciliation(market, now, options.snapshot);
  function losePrices() {
    options.onPriceGap?.();
    if (lastPrice) lastPrice.valid = false;
    sync?.cancel();
    market.interrupt();
    for (const stamp of records.values()) stamp.valid = false;
  }
  function gap() {
    depth?.reset(currentGeneration, "Disconnected");
    losePrices();
    lastPriceTraffic = undefined;
    lastCandleTraffic = undefined;
    lastPrice = undefined;
    priceSince = undefined;
    candleSince = undefined;
    lastCandle = undefined;
    suspect = false;
  }
  function check() {
    const since = lastPrice?.at ?? priceSince;
    if (since !== undefined && !suspect && now() - since > limits.priceGapMs) {
      suspect = true;
      losePrices();
    }
  }
  const transport = createTransport({
    catalog,
    now,
    dial: options.dial,
    random: options.random,
    onGap: gap,
    onGeneration(generation) {
      currentGeneration = generation;
      depth?.reset(generation, "Loading");
      market.nextGeneration(generation);
    },
    onActive(stream, generation) {
      if (stream.endsWith("@depth10")) {
        depth?.confirmed(generation);
        return;
      }
      if (stream === prices) {
        priceSince = now();
        void sync?.activate({ source: "binance", generation }).then((keys) => {
          if (!disposed && generation === currentGeneration)
            options.onSync?.(keys.length);
        });
      } else candleSince = now();
      options.onActive?.(stream, generation);
    },
    onDepth: (message) => depth?.receive(message),
    onDepthFailure: () => depth?.reset(currentGeneration, "Unavailable"),
    onMessage(message) {
      if (uncertain) return;
      check();
      const result = market.ingest(message);
      if (result.error === "limit") losePrices();
      if (result.triggers.length) prune();
    },
  });
  function prune() {
    for (const symbol of records.keys())
      if (!market.isActive(symbol)) records.delete(symbol);
  }
  function visibilityChanged() {
    check();
    market.reconcile();
  }
  function suspend() {
    uncertain = true;
    transport.stop();
  }
  function resume() {
    if (uncertain && running) {
      uncertain = false;
      transport.start();
    }
  }
  function stop() {
    if (!running) return;
    running = false;
    clearInterval(timer);
    transport.stop();
    visibility.removeEventListener("visibilitychange", visibilityChanged);
    visibility.removeEventListener("freeze", suspend);
    visibility.removeEventListener("resume", resume);
  }
  function freshness(
    stamp: Stamp | undefined,
    bound: number,
  ): "unknown" | "fresh" | "stale" {
    if (!stamp) return "unknown";
    if (
      !stamp.valid ||
      stamp.generation !== currentGeneration ||
      now() - stamp.at > bound
    )
      return "stale";
    return originFresh(stamp.eventMs, bound);
  }
  return {
    view: market.view,
    alerts: market.alerts,
    rule(...args: Parameters<typeof market.rule>) {
      check();
      market.rule(...args);
      prune();
    },
    updateKeys(keys: readonly string[]) {
      market.updateKeys(keys);
      prune();
    },
    start() {
      if (disposed) throw new Error("Disposed live feed");
      if (!running) {
        running = true;
        uncertain = false;
        visibility.addEventListener("visibilitychange", visibilityChanged);
        visibility.addEventListener("freeze", suspend);
        visibility.addEventListener("resume", resume);
        timer = setInterval(
          () => {
            check();
            depth?.sample();
          },
          Math.min(1000, Math.max(100, Math.floor(limits.priceGapMs / 2))),
        );
        transport.start();
      }
      return stop;
    },
    stop,
    watchDepth(
      symbol: string,
      notify: (reading: BookReading) => void,
      createBook: typeof liveBook,
    ) {
      if (disposed || catalog.get(symbol)?.status !== "TRADING")
        throw new RangeError("Invalid depth session");
      if (depth) transport.depth();
      const next = createBook(symbol, catalog, now, notify);
      depth = next;
      next.reset(
        currentGeneration,
        transport.state().status === "reconnecting" || uncertain
          ? "Disconnected"
          : "Loading",
      );
      transport.depth(symbol);
      return () => {
        if (depth !== next) return;
        depth = undefined;
        transport.depth();
      };
    },
    chart(symbol?: string, next: Candle["interval"] = "1m") {
      if (symbol === selected && interval === next) return;
      transport.chart(symbol, next);
      interval = next;
      selected = symbol;
      lastCandle = undefined;
      lastCandleTraffic = undefined;
      candleSince = transport.state().candle ? now() : undefined;
    },
    health(symbol: string) {
      check();
      const stamp = records.get(symbol);
      const since = lastCandleTraffic ?? candleSince;
      const activity = lastPriceTraffic ?? priceSince;
      return {
        ...transport.state(),
        mode: "live",
        source: "binance",
        priceSilent:
          activity !== undefined && now() - activity > limits.priceGapMs,
        coverageUncertain: suspect,
        lastPriceMs: lastPrice?.at,
        feedFreshness: freshness(lastPrice, limits.priceMs),
        price: freshness(stamp, limits.priceMs),
        ageMs: stamp ? now() - stamp.at : undefined,
        priceGeneration: stamp?.generation,
        candleSilent: since !== undefined && now() - since > limits.candleGapMs,
        candleFreshness: freshness(lastCandle, limits.candleMs),
      };
    },
    dispose() {
      depth = undefined;
      transport.depth();
      stop();
      disposed = true;
      records.clear();
      market.dispose();
    },
  };
}
