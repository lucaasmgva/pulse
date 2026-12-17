"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Board } from "../market/dashboard";
import { Screener } from "../market/screener";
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
  const [reading, setReading] = useState(initial);
  const [profile, setProfile] = useState<Profile>("calm");
  const [seed, setSeed] = useState(42);
  const [silent, setSilent] = useState(false);
  const [active, setActive] = useState<ReturnType<typeof startDemo> | null>(
    null,
  );
  useEffect(() => {
    const current = startDemo(profile, seed, setReading);
    current.hydrate(profile === "calm" ? snapshot : demoData(profile, false));
    setActive(current);
    return () => {
      current.dispose();
    };
  }, [profile, seed, snapshot]);
  const down = reading.connection === "Disconnected";
  return (
    <>
      <Board snapshot={snapshot} session={active} reading={reading} />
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
      {active ? (
        <Screener key={`${profile}-${seed}`} session={active} />
      ) : (
        <p>Loading market screener…</p>
      )}
    </>
  );
}

function Intercepted() {
  const [reading, setReading] = useState(initial);
  const [feed, setFeed] = useState<ReturnType<typeof createLiveFeed> | null>(
    null,
  );
  useEffect(() => {
    const symbol = "DEMO1USDT";
    const controller = createLiveFeed({
      catalog: new Map([
        [
          symbol,
          { symbol, baseAsset: "DEMO1", quoteAsset: "USDT", status: "TRADING" },
        ],
      ]),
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
  }, []);
  useLiveFeed(feed);
  return <Health reading={reading} source="Intercepted socket" />;
}

export function Diagnostics({
  intercepted,
  snapshot,
}: {
  intercepted: boolean;
  snapshot: Dashboard;
}) {
  return intercepted ? <Intercepted /> : <Demo snapshot={snapshot} />;
}
