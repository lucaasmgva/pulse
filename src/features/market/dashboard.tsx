"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { liveHistory, spans } from "../coin/candles";
import {
  type Dashboard,
  decodeSnapshot,
  featured,
} from "../feed/dashboard-data";
import type { Reading } from "../feed/diagnostic-session";
import { Favorite, useWatchlist, WatchlistWarning } from "./favorite";
import { PriceCard } from "./price-card";
import type { Session } from "./screen";
import { limit } from "./series";
import { highlights, pageSize } from "./watchlist";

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
  const [client] = useState(() => new QueryClient());
  const live = snapshot.source === "binance";
  const common = labels(live);
  const catalog = session?.catalog ?? snapshot.catalog;
  const eligible = useMemo(
    () =>
      new Map(
        catalog.filter((p) => p.status === "TRADING").map((p) => [p.symbol, p]),
      ),
    [catalog],
  );
  const picks = useMemo(
    () => (live ? highlights(new Set(eligible.keys())) : featured),
    [live, eligible],
  );
  const prefs = useWatchlist();
  const favorites = useStore(prefs, (s) => s.symbols);
  const [only, setOnly] = useState(false);
  const filter = useRef<HTMLButtonElement>(null);
  const [initial] = useState(() => decodeSnapshot(snapshot));
  const [index, setIndex] = useState(0);
  const pages = Math.max(1, Math.ceil(favorites.length / pageSize));
  const page = Math.min(index, pages - 1);
  const visible = useMemo(
    () =>
      only ? favorites.slice(page * pageSize, (page + 1) * pageSize) : picks,
    [only, favorites, page, picks],
  );
  useEffect(() => {
    session?.trackCards(visible.filter((key) => eligible.has(key)));
  }, [session, visible, eligible]);
  useEffect(() => () => session?.trackCards([]), [session]);
  function removed() {
    filter.current?.focus();
    if (page > 0 && favorites.length === page * pageSize + 1)
      setIndex(page - 1);
  }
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
          onClick={() => {
            setOnly(!only);
            setIndex(0);
          }}
        >
          {only ? "Show all pairs" : `Watchlist (${favorites.length})`}
        </button>
      </div>
      <WatchlistWarning />
      {only ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="status">
            Watchlist ({favorites.length})
            {pages > 1 && ` · Page ${page + 1} of ${pages}`}
          </p>
          {pages > 1 && (
            <>
              <button
                type="button"
                className="min-h-11 px-3 text-primary underline disabled:text-muted-foreground"
                disabled={page === 0}
                onClick={() => {
                  setIndex(page - 1);
                  filter.current?.focus();
                }}
              >
                Previous page
              </button>
              <button
                type="button"
                className="min-h-11 px-3 text-primary underline disabled:text-muted-foreground"
                disabled={page === pages - 1}
                onClick={() => {
                  setIndex(page + 1);
                  filter.current?.focus();
                }}
              >
                Next page
              </button>
            </>
          )}
        </div>
      ) : (
        live && (
          <p className="text-sm text-muted-foreground">
            Editorial highlights · Not a ranking
          </p>
        )
      )}
      {!visible.length && (
        <p>Your watchlist is empty. Show all pairs to add a favorite.</p>
      )}
      <QueryClientProvider client={client}>
        <div className="grid gap-panel md:grid-cols-2 xl:grid-cols-3">
          {visible.map((symbol, slot) => {
            const pair = eligible.get(symbol);
            if (!pair)
              return (
                <div key={symbol} className="min-w-0 rounded-xl bg-card p-4">
                  <p className="break-all">{symbol}</p>
                  <p>Currently unavailable</p>
                  <Favorite symbol={symbol} label={symbol} onRemove={removed} />
                </div>
              );
            const price = initial.find((row) => row.market.symbol === symbol);
            return (
              <div className="min-w-0" key={symbol}>
                {session ? (
                  <Current
                    pair={pair}
                    slot={slot}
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
                <Favorite
                  symbol={symbol}
                  label={`${pair.baseAsset} / ${pair.quoteAsset}`}
                  onRemove={only ? removed : undefined}
                />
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
