"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { notifications } from "../alerts/notifications";
import { AlertPanel } from "../alerts/panel";
import { alertPreferences } from "../alerts/preferences";
import { type Candle, type Interval, pairFor } from "../coin/candles";
import { Detail, InitialDetail } from "../coin/detail";
import { Board } from "../market/dashboard";
import { Screener } from "../market/screener";
import { append } from "../market/series";
import { readCatalog } from "./contracts";
import { type Dashboard, demoData } from "./dashboard-data";
import { profiles } from "./demo";
import {
  initial,
  type Profile,
  type Reading,
  startDemo,
} from "./diagnostic-session";
import { createLiveFeed } from "./live-feed";
import { useLiveFeed } from "./use-live-feed";

const time = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "UTC",
});
const count = new Intl.NumberFormat("en-US");

function Health({ reading, source }: { reading: Reading; source: string }) {
  const metrics = [
    ["Connection", reading.connection],
    ["Price feed", reading.freshness],
    ["Reconnects", String(reading.reconnects)],
    [
      "Last valid arrival",
      reading.last === null
        ? "Unavailable"
        : `${time.format(reading.last)} UTC`,
    ],
    [
      "Arrival age",
      reading.age === null
        ? "Unavailable"
        : `${(reading.age / 1000).toFixed(1)} s`,
    ],
    ["Source", source],
  ];
  return (
    <Card>
      <section aria-labelledby="health">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="health" className="text-2xl font-semibold tracking-tight">
            Feed health
          </h2>
          <span className="rounded-lg bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground">
            {source === "Local simulator"
              ? "Demo"
              : source === "Intercepted socket"
                ? "WebSocket test"
                : "Live mode"}
          </span>
        </div>
        <dl className="mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-3">
          {metrics.map(([label, value]) => (
            <div key={label} className="border-t border-border pt-3">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Card>
  );
}

function Demo({ snapshot }: { snapshot: Dashboard }) {
  const [preferences] = useState(() => {
    const catalog = readCatalog({ symbols: demoData("burst", false).catalog });
    if (!catalog) throw Error("Invalid demo alert catalog");
    return alertPreferences("demo", catalog);
  });
  useEffect(() => {
    void preferences.restore();
  }, [preferences]);
  const path = usePathname();
  const pair = path.startsWith("/coin/") ? pairFor(path.slice(6)) : null;
  const [reading, setReading] = useState(initial);
  const [profile, setProfile] = useState<Profile>("calm");
  const [seed, setSeed] = useState(42);
  const [silent, setSilent] = useState(false);
  const [active, setActive] = useState<ReturnType<typeof startDemo> | null>(
    null,
  );
  useEffect(() => {
    const current = startDemo(profile, seed, setReading, preferences);
    current.hydrate(profile === "calm" ? snapshot : demoData(profile, false));
    setActive(current);
    return () => {
      current.dispose();
    };
  }, [profile, seed, snapshot, preferences]);
  const down = reading.connection === "Disconnected";
  if (path !== "/" && !pair) return null;
  return (
    <>
      {pair ? (
        active ? (
          <Detail
            key={`${pair.symbol}-${active.seed}-${active.profile}`}
            symbol={pair.symbol}
            session={active}
            paused={!!reading.paused}
            generation={reading.epoch ?? 0}
          />
        ) : (
          <InitialDetail snapshot={snapshot} symbol={pair.symbol} />
        )
      ) : (
        <Board snapshot={snapshot} session={active} reading={reading} />
      )}
      <Health reading={reading} source="Local simulator" />
      <Card>
        <section aria-labelledby="controls" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="controls" className="text-xl font-semibold">
              Demo controls
            </h2>
            <span className="text-sm text-muted-foreground">Seed {seed}</span>
          </div>
          <p className="text-muted-foreground">
            Simulated prices only. Changing the profile or seed restarts the
            session.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(["calm", "burst"] as const).map((key) => (
              <Button
                type="button"
                key={key}
                aria-pressed={profile === key}
                onClick={() => {
                  if (key !== profile) {
                    setSilent(false);
                    setProfile(key);
                  }
                }}
              >
                {profile === key && <span aria-hidden="true">✓</span>}
                {key === "calm" ? "Calm" : "Burst"}
              </Button>
            ))}
            <Button
              className="col-span-2 sm:col-span-1"
              type="button"
              onClick={() => {
                setSilent(false);
                setSeed((value) => (value + 1) >>> 0);
              }}
            >
              Next seed
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {profiles[profile].symbols} pairs ·{" "}
            {profile === "calm"
              ? "5 items per second"
              : "1,000 items every 2 seconds"}{" "}
            (target)
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Button
              type="button"
              onClick={() => {
                active?.disconnect();
                setSilent(false);
              }}
            >
              {down ? "Reconnect" : "Disconnect"}
            </Button>
            <Button
              type="button"
              disabled={down}
              onClick={() => {
                active?.silence();
                setSilent((v) => !v);
              }}
            >
              {silent ? "Resume feed" : "Simulate silence"}
            </Button>
            <Button
              type="button"
              disabled={down || silent}
              onClick={() => active?.malformed()}
            >
              Send invalid data
            </Button>
          </div>
          <p className="text-sm font-medium">
            Accepted items: {count.format(reading.accepted)} · Invalid messages:{" "}
            {reading.invalid}
          </p>
        </section>
      </Card>
      {active && (
        <AlertPanel
          key={`alerts-${active.profile}-${active.seed}`}
          preferences={preferences}
          mode="demo"
          catalog={active.catalog}
          rule={active.rule}
          crossing={active.crossing}
          paused={down || silent}
        />
      )}
      {pair ? null : active ? (
        <Screener key={`${profile}-${seed}`} session={active} />
      ) : (
        <p>Loading market screener…</p>
      )}
    </>
  );
}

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
  for (const key of symbols.slice(0, 6)) samples.set(key, []);
  const listeners = new Set<() => void>();
  let candle: ((c: Candle) => void) | undefined;
  let sync = "REST snapshot · awaiting subscription";
  const start = performance.now();
  let clock: { server: number; sent: number; received: number } | undefined;
  const abort = new AbortController();
  async function calibrate(retry = true) {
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
    rules: preferences.bind(delivery.send),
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
    for (const pair of snapshot.catalog.slice(0, 6)) {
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
        ? "Binance · Unknown age"
        : `Binance · ${h.price === "stale" ? "Last known price" : h.price === "fresh" ? "Recent update" : "Freshness unknown"} · Received ${Math.floor(h.ageMs / 1000)}s ago`;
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
function Live({ snapshot }: { snapshot: Dashboard }) {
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
    <>
      {reading.freshness === "No recent updates" && (
        <Card>
          <p>Binance price updates unavailable. Last values may be stale.</p>
          <Retry />
        </Card>
      )}
      {path === "/" && (
        <Board snapshot={snapshot} reading={reading} session={session} />
      )}
      {pair && !session && (
        <InitialDetail snapshot={snapshot} symbol={pair.symbol} />
      )}
      {pair && session && (
        <Detail
          key={pair.symbol}
          symbol={pair.symbol}
          session={session}
          paused={!!reading.paused}
          generation={reading.epoch ?? 0}
        />
      )}
      <Health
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
      {session && path === "/" && <Screener session={session} />}
    </>
  );
}
function Retry() {
  return (
    <Button type="button" onClick={() => location.reload()}>
      Retry Binance
    </Button>
  );
}

function Intercepted() {
  const [catalog] = useState(
    () =>
      new Map([
        [
          "DEMO1USDT",
          {
            symbol: "DEMO1USDT",
            baseAsset: "DEMO1",
            quoteAsset: "USDT",
            status: "TRADING",
          },
        ],
      ]),
  );
  const [preferences] = useState(() => alertPreferences("live", catalog));
  const [delivery] = useState(() =>
    notifications(
      "live",
      typeof Notification === "undefined" ? undefined : Notification,
      () => !document.hidden && window.isSecureContext,
    ),
  );
  const [reading, setReading] = useState(initial);
  const [feed, setFeed] = useState<ReturnType<typeof createLiveFeed> | null>(
    null,
  );
  useEffect(() => {
    const symbol = "DEMO1USDT";
    void preferences.restore();
    const controller = createLiveFeed({
      catalog,
      rules: preferences.bind(delivery.send),
      symbols: [symbol],
      visibility: document,
      // Test-only socket destination is loopback even if interception is missing.
      dial: (url) =>
        new WebSocket(
          `ws://${location.host}${new URL(url).pathname}${new URL(url).search}`,
        ),
      originAgeMs: (ms) => Date.now() - ms,
      limits: {
        priceMs: 3000,
        priceGapMs: 5000,
        candleMs: 3000,
        candleGapMs: 5000,
      },
    });
    setFeed(controller);
    const timer = setInterval(() => {
      const h = controller.health(symbol);
      setReading({
        ...initial,
        connection: h.status[0].toUpperCase() + h.status.slice(1),
        freshness:
          h.price === "fresh"
            ? "Fresh"
            : h.price === "stale"
              ? "No recent updates"
              : "Unknown",
        reconnects: Math.max(0, h.generation - 1),
        age: h.ageMs ?? null,
        last: h.ageMs === undefined ? null : Date.now() - h.ageMs,
      });
    }, 100);
    return () => {
      clearInterval(timer);
      controller.dispose();
    };
  }, [catalog, preferences, delivery]);
  useLiveFeed(feed);
  return (
    <>
      <Health reading={reading} source="Intercepted socket" />
      {feed && (
        <AlertPanel
          mode="live"
          catalog={[...catalog.values()]}
          preferences={preferences}
          rule={feed.rule}
          enable={delivery.enable}
        />
      )}
    </>
  );
}

export function Diagnostics({
  intercepted,
  snapshot,
  available,
}: {
  intercepted: boolean;
  snapshot: Dashboard | null;
  available: boolean;
}) {
  if (intercepted) return <Intercepted />;
  const demo = snapshot?.source === "demo";
  return (
    <>
      {available && (
        <Button
          type="button"
          onClick={() => {
            // biome-ignore lint/suspicious/noDocumentCookie: non-sensitive local mode switch, including WebKit
            document.cookie = demo
              ? "pulse-demo=; Max-Age=0; Path=/; SameSite=Lax"
              : "pulse-demo=1; Path=/; SameSite=Lax";
            location.assign("/");
          }}
        >
          {demo ? "Try Binance" : "Return to demo"}
        </Button>
      )}
      {!snapshot ? (
        <Card>
          <p role="alert">
            Binance unavailable. Could not load markets. No live feed is active.
          </p>
          <Retry />
        </Card>
      ) : demo ? (
        <Demo snapshot={snapshot} />
      ) : (
        <Live snapshot={snapshot} />
      )}
    </>
  );
}
