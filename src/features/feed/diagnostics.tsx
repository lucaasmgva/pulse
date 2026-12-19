"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { notifications } from "../alerts/notifications";
import { AlertPanel } from "../alerts/panel";
import { alertPreferences } from "../alerts/preferences";
import { pairFor } from "../coin/candles";
import { Detail } from "../coin/detail";
import { Board } from "../market/dashboard";
import { Screener } from "../market/screener";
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
            {source === "Local simulator" ? "Demo" : "WebSocket test"}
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
          <p>Connecting to the simulated feed…</p>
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

function Live() {
  const path = usePathname();
  const pair = path.startsWith("/coin/") ? pairFor(path.slice(6)) : null;
  const [catalog, setCatalog] = useState<Map<
    string,
    { symbol: string; baseAsset: string; quoteAsset: string; status: string }
  > | null>(null);
  const [preferences, setPreferences] = useState<ReturnType<
    typeof alertPreferences
  > | null>(null);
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

  // Fetch the real catalog once from the server
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch("/api/snapshot?profile=calm", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) return;
        const body = await response.json();
        const parsed = readCatalog({ symbols: body.catalog });
        if (!parsed) return;
        setCatalog(new Map(parsed));
        const prefs = alertPreferences("live", parsed);
        void prefs.restore();
        setPreferences(prefs);
      } catch {
        // Catalog unavailable; stay in connecting state
      }
    })();
    return () => controller.abort();
  }, []);

  // Connect to Binance once we have the catalog
  useEffect(() => {
    if (!catalog || !preferences) return;
    const symbols = [...catalog.keys()];
    const controller = createLiveFeed({
      catalog,
      rules: preferences.bind(delivery.send),
      symbols,
      visibility: document,
      originAgeMs: (ms) => Date.now() - ms,
      limits: {
        priceMs: 3000,
        priceGapMs: 5000,
        candleMs: 3000,
        candleGapMs: 5000,
      },
      snapshot: (signal) =>
        fetch("/api/snapshot?profile=calm", { signal, cache: "no-store" }),
    });
    setFeed(controller);
    const timer = setInterval(() => {
      const h = controller.health(symbols[0]);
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
    }, 200);
    return () => {
      clearInterval(timer);
      controller.dispose();
    };
  }, [catalog, preferences, delivery]);

  useLiveFeed(feed);

  if (!catalog || !preferences) {
    return (
      <Card>
        <p className="text-center font-semibold">
          Connecting to Binance live feed…
        </p>
      </Card>
    );
  }

  return (
    <>
      {pair && feed ? (
        <Detail
          key={pair.symbol}
          symbol={pair.symbol}
          session={{
            catalog: [...catalog.values()],
            view: feed.view,
            subscribeAge: () => () => {},
            freshness: () => "Live feed",
            seed: 0,
            profile: "calm" as const,
            elapsed: () => 0,
            rule: feed.rule,
            crossing: () => {
              throw Error("Not available in live mode");
            },
            hydrate() {},
            disconnect() {},
            silence() {},
            malformed() {},
            dispose() {},
          }}
          paused={reading.connection === "Disconnected"}
          generation={reading.reconnects}
        />
      ) : null}
      <Health reading={reading} source="Binance live" />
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
  mode,
}: {
  intercepted: boolean;
  snapshot: Dashboard;
  mode: "demo" | "live";
}) {
  if (intercepted) return <Intercepted />;
  if (mode === "live") return <Live />;
  return <Demo snapshot={snapshot} />;
}
