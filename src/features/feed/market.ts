import {
  type Book,
  configure,
  createBook,
  interrupt,
  type Observation,
  observe,
} from "../alerts/engine";
import {
  type Catalog,
  type FeedEvent,
  type Message,
  normalize,
  type Origin,
} from "./contracts";
import { type CopyProbe, marketStore } from "./market-store";

type Price = Extract<FeedEvent, { kind: "price" }>;
type Reference = { event: Price; receivedMs: number };
type Options = {
  rules?: {
    initial: Book["alerts"];
    changed: (alerts: Book["alerts"], durable: boolean) => void;
  };
  publication?: {
    copied: CopyProbe;
    candidate: (symbol: string, receivedMs: number) => void;
    boundary: (kind: "item" | "message", flush: () => void) => void;
    rejected: (index: number, reason: string) => void;
  };
  catalog: Catalog;
  origin: Origin;
  symbols: readonly string[];
  visibility: Pick<
    Document,
    "hidden" | "addEventListener" | "removeEventListener"
  >;
  now: () => number;
  maxAgeMs: number;
  silenceMs: number;
  manageVisibility?: boolean;
  onCandle?: (
    event: Extract<FeedEvent, { kind: "candle" }>,
    receivedMs: number,
  ) => void;
  onPrice?: (event: Price, receivedMs: number, tracked: boolean) => void;
  // Origin clock comparability and proof of duplicates belong to the adapter.
  assess: (
    price: Price,
    receivedMs: number,
  ) => Pick<Observation, "accepted" | "freshness">;
};

export function createMarket(options: Options) {
  const { catalog, visibility, now, maxAgeMs, silenceMs } = options;
  if (![maxAgeMs, silenceMs].every((n) => Number.isFinite(n) && n > 0))
    throw new RangeError("Invalid time bounds");
  const store = marketStore(catalog.keys(), options.publication?.copied);
  const logical = new Map<string, Reference>();
  const revisions = new Map<string, number>();
  let epoch = 0;
  let request = 0;
  function beginSnapshot() {
    const id = ++request;
    const started = epoch;
    const before = new Map(revisions);
    return (message: Message, ageMs: number | null) => {
      if (
        closed ||
        id !== request ||
        epoch !== started ||
        message.channel.type !== "snapshot" ||
        ageMs === null ||
        !Number.isFinite(ageMs) ||
        ageMs < 0 ||
        ageMs > maxAgeMs
      )
        return [];
      const batch = normalize(message, book.origin, catalog);
      if (batch.error) return [];
      request++;
      const changes = new Map<
        string,
        Extract<FeedEvent, { kind: "snapshot" }>
      >();
      const seen = new Set<string>();
      for (const item of batch.items) {
        if (!("event" in item) || item.event.kind !== "snapshot") continue;
        const key = item.event.market.symbol;
        if (seen.has(key)) {
          changes.delete(key);
          continue;
        }
        seen.add(key);
        // REST and WS clocks have no shared ordering guarantee.
        if (
          !requested.has(key) ||
          before.get(key) !== revisions.get(key) ||
          revisions.has(key)
        )
          continue;
        changes.set(key, item.event);
      }
      store.publish(changes);
      return [...changes.keys()];
    };
  }
  let pending = new Map<string, Price>();
  let book = createBook({ ...options.origin });
  if (options.rules)
    book = interrupt({ ...book, alerts: options.rules.initial });
  let lastValid: number | undefined;
  let closed = false;
  let requested = new Set<string>();
  let watched = new Set<string>();
  function active(key: string) {
    return requested.has(key) || watched.has(key);
  }
  function syncAlerts() {
    const mode = book.origin.source === "demo" ? "demo" : "live";
    const previous = watched;
    watched = new Set();
    for (const alert of book.alerts)
      if (
        alert.mode === mode &&
        alert.state !== "triggered" &&
        alert.state !== "suspended" &&
        catalog.get(alert.symbol)?.status === "TRADING"
      )
        watched.add(alert.symbol);
    for (const key of previous) if (!active(key)) logical.delete(key);
  }

  function gap(origin = book.origin) {
    epoch++;
    book = interrupt(book, origin);
    logical.clear();
    pending.clear();
    lastValid = undefined;
    if (book.alerts.length) options.rules?.changed(book.alerts, false);
  }
  function checkSilence(at: number) {
    if (
      lastValid !== undefined &&
      (at < lastValid || at - lastValid > silenceMs)
    )
      gap();
  }
  function reconcile() {
    if (closed) return;
    checkSilence(now());
    flush();
  }
  function flush() {
    if (visibility.hidden || !pending.size) return;
    const delta = pending;
    pending = new Map();
    store.publish(delta);
  }
  function updateKeys(symbols: readonly string[]) {
    if (closed) return;
    const next = new Set<string>();
    for (const symbol of symbols)
      if (catalog.get(symbol)?.status === "TRADING") next.add(symbol);
    const previous = requested;
    requested = next;
    const removed = new Map<string, undefined>();
    for (const key of previous)
      if (!next.has(key)) {
        pending.delete(key);
        revisions.delete(key);
        if (!active(key)) logical.delete(key);
        removed.set(key, undefined);
      }
    for (const key of next)
      if (!previous.has(key)) {
        const ref = logical.get(key);
        if (ref && now() - ref.receivedMs <= maxAgeMs)
          pending.set(key, ref.event);
      }
    if (removed.size) store.publish(removed);
    reconcile();
  }
  function rule(
    action: "create" | "edit" | "rearm" | "remove",
    value: unknown,
  ) {
    if (closed) throw new Error("Market closed");
    if (action === "remove") {
      const alerts = book.alerts.filter((a) => a.id !== value);
      if (alerts.length === book.alerts.length) throw Error("Unknown alert");
      book = { ...book, alerts };
      syncAlerts();
      options.rules?.changed(alerts, true);
      return;
    }
    const at = now();
    checkSilence(at);
    const candidate = configure(book, catalog, action, value);
    const target = candidate.alerts.find((a, i) => a !== book.alerts[i]);
    const ref = target && logical.get(target.symbol);
    book =
      ref && at >= ref.receivedMs && at - ref.receivedMs <= maxAgeMs
        ? configure(book, catalog, action, value, {
            ...book.origin,
            event: ref.event,
            accepted: true,
            freshness: "fresh",
            continuity: "continuous",
          })
        : candidate;
    syncAlerts();
    options.rules?.changed(book.alerts, true);
  }
  function ingest(message: Message) {
    const accepted: Price[] = [];
    const triggers: ReturnType<typeof observe>["triggers"] = [];
    if (closed) return { accepted, triggers };
    const batch = normalize(message, book.origin, catalog);
    if (batch.error === "limit") gap();
    if (batch.error) return { accepted, triggers, error: batch.error };
    const at = now();
    checkSilence(at);
    const beforeAlerts = book.alerts;
    for (const item of batch.items) {
      if (!("event" in item)) {
        options.publication?.rejected(item.index, item.error);
        continue;
      }
      if (item.event.kind === "candle" && message.channel.type === "stream") {
        options.onCandle?.(item.event, message.receivedMs);
      }
      if (item.event.kind !== "price") continue;
      const event = item.event;
      const key = event.market.symbol;
      const decision = options.assess(event, message.receivedMs);
      const age = at - message.receivedMs;
      if (
        !decision.accepted ||
        decision.freshness !== "fresh" ||
        !(age >= 0 && age <= maxAgeMs)
      ) {
        options.publication?.rejected(item.index, "ineligible");
        continue;
      }
      lastValid = message.receivedMs;
      options.onPrice?.(event, message.receivedMs, active(key));
      if (!active(key)) continue;
      revisions.set(key, (revisions.get(key) ?? 0) + 1);
      const result = observe(book, {
        ...book.origin,
        accepted: true,
        freshness: "fresh",
        event,
        continuity: "continuous",
      });
      book = result.book;
      for (const trigger of result.triggers) triggers.push({ ...trigger });
      accepted.push({ ...event, market: { ...event.market } });
      logical.set(key, { event, receivedMs: message.receivedMs });
      if (requested.has(key)) {
        pending.set(key, event);
        options.publication?.candidate(key, message.receivedMs);
        options.publication?.boundary("item", flush);
      }
    }
    if (triggers.length) syncAlerts();
    if (beforeAlerts !== book.alerts)
      options.rules?.changed(book.alerts, triggers.length > 0);
    if (options.publication) options.publication.boundary("message", flush);
    else reconcile();
    return { accepted, triggers };
  }
  syncAlerts();
  updateKeys(options.symbols);
  if (options.manageVisibility !== false)
    visibility.addEventListener("visibilitychange", reconcile);
  return {
    view: store.view,
    // Initial REST values are display-only. No alert reference, revision or freshness.
    seedDisplay(text: string) {
      if (
        closed ||
        book.origin.source !== "binance" ||
        book.origin.generation !== 0
      )
        return;
      const batch = normalize(
        {
          ...book.origin,
          text,
          receivedMs: now(),
          channel: { type: "snapshot" },
        },
        book.origin,
        catalog,
      );
      const changes = new Map<
        string,
        Extract<FeedEvent, { kind: "snapshot" }>
      >();
      for (const item of batch.items) {
        if (
          "event" in item &&
          item.event.kind === "snapshot" &&
          requested.has(item.event.market.symbol)
        )
          changes.set(item.event.market.symbol, item.event);
      }
      store.publish(changes);
    },
    beginSnapshot,
    reconcile,
    ingest,
    rule,
    updateKeys,
    alerts: () => structuredClone(book.alerts),
    counts: () => ({
      active: new Set([...requested, ...watched]).size,
      logical: logical.size,
      pending: pending.size,
    }),
    interrupt: () => gap(),
    nextGeneration(generation: number) {
      if (!closed && generation > book.origin.generation)
        gap({ ...book.origin, generation });
    },
    isActive: active,
    dispose() {
      if (closed) return;
      closed = true;
      visibility.removeEventListener("visibilitychange", reconcile);
      requested.clear();
      watched.clear();
      pending.clear();
      logical.clear();
      store.clear();
    },
  };
}
