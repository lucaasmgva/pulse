import { useEffect, useState } from "react";
import { notifications } from "../alerts/notifications";
import { AlertPanel } from "../alerts/panel";
import { alertPreferences } from "../alerts/preferences";
import { initial } from "./diagnostic-session";
import { FeedHealth } from "./feed-health";
import { createLiveFeed } from "./live-feed";
import { MarketShell, type ShellSlots } from "./market-shell";
import { useLiveFeed } from "./use-live-feed";

export default function Intercepted({ shell }: { shell: ShellSlots }) {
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
    <MarketShell
      mode="test"
      appearance={shell.appearance}
      available={false}
      title={shell.children}
      reading={reading}
      ready={!!feed}
    >
      <FeedHealth
        badge="WebSocket test"
        reading={reading}
        source="Intercepted socket"
      />
      {feed && (
        <AlertPanel
          mode="live"
          catalog={[...catalog.values()]}
          preferences={preferences}
          rule={feed.rule}
          enable={delivery.enable}
        />
      )}
    </MarketShell>
  );
}
