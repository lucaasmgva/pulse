import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { notifications } from "../alerts/notifications";
import { AlertPanel } from "../alerts/panel";
import { alertPreferences } from "../alerts/preferences";
import type { Candle, Interval } from "../coin/candles";
import { Detail, InitialDetail } from "../coin/detail";
import { respectLimit, restDeadline } from "../coin/history-access";
import { Board } from "../market/dashboard";
import { Screener } from "../market/screener";
import { append } from "../market/series";
import { readCatalog } from "./contracts";
import type { Dashboard } from "./dashboard-data";
import { initial, type Reading } from "./diagnostic-session";
import { FeedHealth } from "./feed-health";
import { createLiveFeed } from "./live-feed";
import { MarketShell, type SessionProps } from "./market-shell";

function liveSession(
  snapshot: Dashboard,
  preferences: ReturnType<typeof alertPreferences>,
  delivery: ReturnType<typeof notifications>,
  report: (r: Reading) => void,
) {
  const catalog = readCatalog({ symbols: snapshot.catalog });
  if (!catalog || snapshot.source !== "binance")
    throw Error("Invalid live source");
  const symbols = [...catalog.keys()];
  const samples = new Map<string, readonly number[]>();
  const listeners = new Set<() => void>();
  let candle: ((c: Candle) => void) | undefined;
  let sync = "REST snapshot · awaiting subscription";
  const start = performance.now();
  let clock: { server: number; sent: number; received: number } | undefined;
  const abort = new AbortController();
  async function calibrate(retry = true) {
    if (restDeadline() > Date.now()) return;
    const sent = performance.now();
    try {
      const response = await fetch(
        "https://data-api.binance.vision/api/v3/time",
        {
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(3500)]),
        },
      );
      respectLimit(response);
      if (!response.ok || Number(response.headers.get("age") ?? 0) !== 0)
        return;
      const body = await response.json();
      const received = performance.now();
      if (Number.isSafeInteger(body?.serverTime) && received - sent < 1500) {
        clock = { server: body.serverTime, sent, received };
        return;
      }
    } catch {
      if (abort.signal.aborted) return;
    }
    if (retry && !abort.signal.aborted) await calibrate(false);
  }
  void calibrate();
  const refresh = setInterval(() => void calibrate(), 300000);
  const controller = createLiveFeed({
    catalog,
    symbols,
    visibility: document,
    initialText: snapshot.text,
    rules: preferences.bind(delivery.send, catalog),
    originAgeMs(event) {
      const now = performance.now();
      if (!clock || now - clock.received > 310000) return undefined;
      return clock.server + now - clock.sent - event;
    },
    limits: {
      priceMs: 3000,
      priceGapMs: 5000,
      candleMs: 3000,
      candleGapMs: 5000,
    },
    snapshot: (signal) =>
      fetch("/api/snapshot?profile=calm", {
        signal,
        cache: "no-store",
        redirect: "error",
      }),
    onSync(count) {
      sync = count
        ? `REST refresh applied to ${count} pairs`
        : "REST refresh unconfirmed · retaining observed values";
    },
    onPrice(symbol, close) {
      const values = samples.get(symbol);
      if (values) samples.set(symbol, append(values, Number(close)));
    },
    onPriceGap() {
      // Keep visible keys and the last quote, never bridge a coverage gap.
      for (const symbol of samples.keys()) samples.set(symbol, []);
    },
    onCandle(event) {
      candle?.(event);
    },
  });
  const timer = setInterval(() => {
    const h = controller.health(symbols[0]);
    const now = performance.now();
    const age =
      h.lastPriceMs === undefined ? null : Math.max(0, now - h.lastPriceMs);
    const cards = new Map<string, NonNullable<Reading["card"]>>();
    for (const key of samples.keys()) {
      const pair = catalog.get(key);
      if (!pair) continue;
      const health = controller.health(pair.symbol);
      if (health.ageMs !== undefined)
        cards.set(pair.symbol, {
          symbol: pair.symbol,
          base: pair.baseAsset,
          quote: pair.quoteAsset,
          samples: samples.get(pair.symbol) ?? [],
          state: health.price,
          ageSeconds: Math.floor(health.ageMs / 1000),
        });
    }
    const silent =
      h.priceSilent ||
      h.coverageUncertain ||
      (age === null && now - start > 10000);
    report({
      ...initial,
      cards,
      sync,
      epoch: h.generation,
      paused: h.status !== "connected",
      connection: h.status[0].toUpperCase() + h.status.slice(1),
      freshness: silent
        ? "No recent updates"
        : h.feedFreshness === "fresh"
          ? "Fresh"
          : h.feedFreshness === "unknown"
            ? "Unknown"
            : "Last known price",
      reconnects: Math.max(0, h.generation - 1),
      age,
      last: age === null ? null : Date.now() - age,
    });
    for (const notify of listeners) notify();
  }, 500);
  controller.start();
  return {
    live: true as const,
    signal: abort.signal,
    watchDepth: controller.watchDepth,
    trackCards(keys: readonly string[]) {
      for (const key of samples.keys())
        if (!keys.includes(key)) samples.delete(key);
      for (const key of keys) if (!samples.has(key)) samples.set(key, []);
    },
    catalog: snapshot.catalog,
    view: controller.view,
    rule: controller.rule,
    elapsed: () => performance.now(),
    subscribeAge(notify: () => void) {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    freshness(key: string) {
      const h = controller.health(key);
      return h.ageMs === undefined
        ? "Binance · Age unknown"
        : `Binance · ${h.price === "stale" ? "Last known price" : h.price === "fresh" ? "Recent update" : "Freshness unknown"} · ${Math.floor(h.ageMs / 1000) < 1 ? "Just received" : `Received ${Math.floor(h.ageMs / 1000)}s ago`}`;
    },
    observe(symbol: string, interval: Interval, receive: (c: Candle) => void) {
      candle = receive;
      controller.chart(symbol, interval);
      return () => {
        candle = undefined;
        controller.chart();
      };
    },
    dispose() {
      clearInterval(timer);
      clearInterval(refresh);
      abort.abort();
      listeners.clear();
      controller.dispose();
    },
  };
}

export function LiveSession({
  snapshot,
  shell,
  depth,
}: SessionProps & { depth: boolean }) {
  const path = usePathname();
  const pair = snapshot.catalog.find(
    (p) => path === `/coin/${encodeURIComponent(p.symbol)}`,
  );
  const [preferences] = useState(() => {
    const catalog = readCatalog({ symbols: snapshot.catalog });
    if (!catalog) throw Error("Invalid catalog");
    return alertPreferences("live", catalog);
  });
  const [delivery] = useState(() =>
    notifications(
      "live",
      typeof Notification === "undefined" ? undefined : Notification,
      () => !document.hidden && window.isSecureContext,
    ),
  );
  const [reading, setReading] = useState(initial);
  const [session, setSession] = useState<ReturnType<typeof liveSession> | null>(
    null,
  );
  useEffect(() => {
    let closed = false;
    let current: ReturnType<typeof liveSession> | undefined;
    void Promise.resolve(preferences.restore()).then(() => {
      if (!closed) {
        current = liveSession(snapshot, preferences, delivery, setReading);
        setSession(current);
      }
    });
    return () => {
      closed = true;
      current?.dispose();
    };
  }, [snapshot, preferences, delivery]);
  return (
    <MarketShell
      mode="live"
      appearance={shell.appearance}
      available={shell.available}
      title={pair ? null : shell.children}
      reading={reading}
      overview={path === "/"}
      ready={!!session}
    >
      {reading.freshness === "No recent updates" && (
        <Card>
          <p>Binance price updates unavailable. Last values may be stale.</p>
          <RetryBinance />
        </Card>
      )}
      {path === "/" && (
        <Board snapshot={snapshot} reading={reading} session={session} />
      )}
      {pair && !session && (
        <InitialDetail
          title={shell.children}
          snapshot={snapshot}
          symbol={pair.symbol}
        />
      )}
      {pair && session && (
        <Detail
          title={shell.children}
          key={pair.symbol}
          symbol={pair.symbol}
          session={session}
          watchDepth={
            depth && pair.status === "TRADING" ? session.watchDepth : undefined
          }
          paused={!!reading.paused}
          generation={reading.epoch ?? 0}
        />
      )}
      <div className={path === "/" ? "market-workspace" : "contents"}>
        {session && path === "/" && <Screener session={session} />}
        <div className="market-tools grid min-w-0 gap-section">
          <FeedHealth
            badge="Live mode"
            reading={reading}
            source={
              reading.freshness === "Fresh"
                ? "Binance live"
                : "Binance · last known data"
            }
          />
          {session && (
            <AlertPanel
              mode="live"
              catalog={snapshot.catalog}
              preferences={preferences}
              rule={session.rule}
              enable={delivery.enable}
            />
          )}
        </div>
      </div>
    </MarketShell>
  );
}

export function RetryBinance() {
  return (
    <Button type="button" onClick={() => location.reload()}>
      Retry Binance
    </Button>
  );
}
