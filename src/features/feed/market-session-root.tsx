"use client";

import dynamic from "next/dynamic";
import { ErrorBoundary } from "@/components/error-boundary";
import { Card } from "@/components/ui/card";
import { AlertShortcuts } from "../alerts/shortcut";
import { WatchlistProvider } from "../market/favorite";
import type { Dashboard } from "./dashboard-data";
import { DemoSession } from "./demo-session";
import { LiveSession, RetryBinance } from "./live-session";
import { MarketShell, type ShellSlots } from "./market-shell";
import { SessionFallback } from "./session-fallback";

// The server authorizes this transport. The split only controls delivery.
const Intercepted = dynamic(() => import("./intercepted"));

export function MarketSessionRoot({
  depth,
  intercepted,
  snapshot,
  ...shell
}: ShellSlots & {
  depth: boolean;
  intercepted: boolean;
  snapshot: Dashboard | null;
}) {
  if (intercepted) return <Intercepted shell={shell} />;
  if (snapshot)
    return (
      <WatchlistProvider key={snapshot.source} source={snapshot.source}>
        <AlertShortcuts>
          <ErrorBoundary fallback={SessionFallback}>
            {snapshot.source === "demo" ? (
              <DemoSession snapshot={snapshot} shell={shell} />
            ) : (
              <LiveSession snapshot={snapshot} shell={shell} depth={depth} />
            )}
          </ErrorBoundary>
        </AlertShortcuts>
      </WatchlistProvider>
    );
  return (
    <MarketShell
      mode="live"
      appearance={shell.appearance}
      available={shell.available}
      title={shell.children}
    >
      <Card className="space-y-4">
        <p role="alert">
          Binance unavailable. Could not load markets. No live feed is active.
        </p>
        <RetryBinance />
      </Card>
    </MarketShell>
  );
}
