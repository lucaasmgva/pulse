"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { liveHistory, spans } from "../coin/candles";
import {
  type Dashboard,
  decodeSnapshot,
  featured,
} from "../feed/dashboard-data";
import type { Reading } from "../feed/diagnostic-session";
import { PriceCard } from "./price-card";
import type { Session } from "./screen";
import { limit } from "./series";
import { createWatchlist } from "./watchlist";

type Pair = Dashboard["catalog"][number];
const samples: readonly number[] = [];
function labels(live: boolean) {
  return live
    ? ({ mode: "Live", source: "Binance" } as const)
    : ({ mode: "Demo", source: "Simulated feed" } as const);
}
function Current({
  pair,
  slot,
  session,
  card,
  connection,
}: {
  pair: Pair;
  slot: number;
  session: Session;
  card: Reading["card"];
  connection: string;
}) {
  const select = session.view.select(pair.symbol);
  const common = labels(!!session.live);
  const close = useStore(session.view, (s) => select(s)?.close);
  const open = useStore(session.view, (s) => select(s)?.open);
  const [foreground, setForeground] = useState(false);
  useEffect(() => {
    if (!session.live) return;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      clearTimeout(timer);
      if (document.hidden) setForeground(false);
      else timer = setTimeout(() => setForeground(true), slot * 200);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [session.live, slot]);
  const history = useQuery<number[]>({
    queryKey: ["binance", pair.symbol, "1m", limit],
    enabled: (query) =>
      !!session.live && foreground && !!close && !!open && !query.state.error,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const rows = await liveHistory(pair, "1m", signal, limit);
      if (
        rows.length < 2 ||
        rows.some(
          (row, i) => i > 0 && row.openMs - rows[i - 1].openMs !== spans["1m"],
        )
      )
        throw Error("Incomplete minute history");
      return rows.map((row) => Number(row.close));
    },
    retry: false,
    staleTime: spans["1m"],
    gcTime: 2 * spans["1m"],
    refetchInterval: (query) => (query.state.error ? false : spans["1m"]),
  });
  if (!close || !open)
    return <PriceCard {...common} connection={connection} state="empty" />;
  return (
    <PriceCard
      {...common}
      source={
        session.live
          ? card?.samples.length
            ? "Binance feed"
            : "Binance snapshot"
          : card?.samples.length
            ? "Simulated feed"
            : "Simulated snapshot"
      }
      connection={connection}
      state={card?.state ?? "unknown"}
      data={{
        base: pair.baseAsset,
        quote: pair.quoteAsset,
        open: Number(open),
        close: Number(close),
        samples: card?.samples ?? samples,
        history: session.live
          ? {
              points: history.data,
              unavailable: history.isError || history.isPaused,
            }
          : undefined,
        ageSeconds: card?.ageSeconds ?? null,
      }}
    />
  );
}
export function Board({
  snapshot,
  session,
  reading,
}: {
  snapshot: Dashboard;
  session: Session | null;
  reading: Reading;
}) {
  const [warning, setWarning] = useState(false);
  const [client] = useState(() => new QueryClient());
  const live = snapshot.source === "binance";
  const common = labels(live);
  const [keys] = useState(() =>
    live ? snapshot.catalog.slice(0, 6).map((p) => p.symbol) : featured,
  );
  const [prefs] = useState(() =>
    createWatchlist(() => setWarning(true), keys, snapshot.source),
  );
  const favorites = useStore(prefs, (s) => s.symbols);
  const [only, setOnly] = useState(false);
  const filter = useRef<HTMLButtonElement>(null);
  const [initial] = useState(() => decodeSnapshot(snapshot));
  useEffect(() => {
    void prefs.persist.rehydrate();
  }, [prefs]);
  const visible = keys.filter((key) => !only || favorites.includes(key));
  return (
    <section aria-labelledby="overview" className="min-w-0 space-y-panel">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-primary">
            {live ? "Binance" : "Demo"} · Spot markets
          </p>
          <h2
            id="overview"
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight sm:text-3xl"
          >
            Market overview
          </h2>
        </div>
        <button
          type="button"
          className="rounded-lg border border-muted-foreground px-4 py-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          aria-pressed={only}
          ref={filter}
          onClick={() => setOnly(!only)}
        >
          {only ? "Show all pairs" : `Watchlist (${favorites.length})`}
        </button>
      </div>
      {warning && (
        <p role="status">
          Saved pairs could not be restored or saved. Your selection still works
          on this page.
        </p>
      )}
      {!visible.length && (
        <p>Your watchlist is empty. Show all pairs to add a favorite.</p>
      )}
      <QueryClientProvider client={client}>
        <div className="grid gap-panel md:grid-cols-2 xl:grid-cols-3">
          {visible.map((symbol) => {
            const pair = snapshot.catalog.find((row) => row.symbol === symbol);
            if (!pair) return null;
            const price = initial.find((row) => row.market.symbol === symbol);
            const saved = favorites.includes(symbol);
            return (
              <div className="min-w-0" key={symbol}>
                {session ? (
                  <Current
                    pair={pair}
                    slot={keys.indexOf(symbol)}
                    session={session}
                    card={reading.cards?.get(symbol)}
                    connection={reading.connection}
                  />
                ) : price ? (
                  <PriceCard
                    {...common}
                    source={live ? "Binance snapshot" : "Simulated snapshot"}
                    connection="Connecting"
                    state="unknown"
                    data={{
                      base: pair.baseAsset,
                      quote: pair.quoteAsset,
                      close: Number(price.close),
                      open: Number(price.open),
                      samples,
                      history: live ? { unavailable: false } : undefined,
                      ageSeconds: null,
                    }}
                  />
                ) : (
                  <PriceCard
                    {...common}
                    connection="Connecting"
                    state="empty"
                  />
                )}
                <button
                  type="button"
                  aria-pressed={saved}
                  onClick={() => {
                    if (only && saved) filter.current?.focus();
                    prefs.setState({
                      symbols: saved
                        ? favorites.filter((key) => key !== symbol)
                        : [...favorites, symbol],
                    });
                  }}
                  className="min-h-11 rounded-lg px-3 text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span aria-hidden="true">{saved ? "★" : "☆"}</span> Watchlist
                  <span className="sr-only">
                    {" "}
                    {pair.baseAsset} / {pair.quoteAsset}
                  </span>
                </button>
                <Link
                  tabIndex={0}
                  prefetch={false}
                  href={`/coin/${symbol}`}
                  className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-primary underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Details
                  <span className="sr-only">
                    {" "}
                    {pair.baseAsset} / {pair.quoteAsset}
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      </QueryClientProvider>
      <p className="text-sm text-muted-foreground">
        {reading.sync ?? "Server snapshot"} ·{" "}
        {live
          ? "Binance Spot. Charts use up to 60 one-minute candles, including the latest provisional close. Session samples are used if history is unavailable."
          : "Simulated data only. Each chart shows session observations, not 24 hours of history."}
      </p>
    </section>
  );
}
