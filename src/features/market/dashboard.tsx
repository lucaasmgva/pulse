"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { liveHistory, spans } from "../coin/candles";
import {
  type Dashboard,
  decodeSnapshot,
  featured,
} from "../feed/dashboard-data";
import type { Reading } from "../feed/diagnostic-session";
import { marketStore } from "../feed/market-store";
import { Favorite, useWatchlist, WatchlistWarning } from "./favorite";
import { PriceCard } from "./price-card";
import type { Session } from "./screen";
import { limit } from "./series";
import { highlights, pageSize } from "./watchlist";

type Pair = Dashboard["catalog"][number];
const samples: readonly number[] = [];
// Keep the same card and link mounted while a touch spans hydration.
const idleView = marketStore([]).view;
function labels(live: boolean) {
  return live
    ? ({ mode: "Live", source: "Binance" } as const)
    : ({ mode: "Demo", source: "Simulated feed" } as const);
}
function Current({
  live,
  price,
  pair,
  slot,
  chartRole,
  session,
  card,
  onRemove,
}: {
  pair: Pair;
  slot: number;
  chartRole?: "featured" | "secondary";
  live: boolean;
  price?: { open: string; close: string };
  session: Session | null;
  card: Reading["card"];
  onRemove?: () => void;
}) {
  const view = session?.view ?? idleView;
  const select = view.select(pair.symbol);
  const common = { ...labels(live), favoriteDisabled: !session, chartRole };
  const close = useStore(view, (s) =>
    session ? select(s)?.close : price?.close,
  );
  const open = useStore(view, (s) => (session ? select(s)?.open : price?.open));
  const [foreground, setForeground] = useState(false);
  useEffect(() => {
    if (!session?.live) return;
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
  }, [session?.live, slot]);
  const history = useQuery<number[]>({
    queryKey: ["binance", pair.symbol, "1m", limit],
    enabled: (query) =>
      !!session?.live && foreground && !!close && !!open && !query.state.error,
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
    return (
      <PriceCard {...common} pair={pair} onRemove={onRemove} state="empty" />
    );
  return (
    <PriceCard
      {...common}
      source={
        live
          ? card?.samples.length
            ? "Binance feed"
            : "Binance snapshot"
          : card?.samples.length
            ? "Simulated feed"
            : "Simulated snapshot"
      }
      pair={pair}
      onRemove={onRemove}
      state={card?.state ?? "unknown"}
      data={{
        open: Number(open),
        close: Number(close),
        samples: card?.samples ?? samples,
        history: live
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
            className="text-2xl font-bold tracking-tight"
          >
            Market overview
          </h2>
        </div>
        <button
          type="button"
          className="min-h-11 rounded-lg bg-selection px-4 py-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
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
        <div
          className="market-grid"
          data-count={visible.length}
          data-watchlist={only || undefined}
        >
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
            const featuredCard = only || slot === 0;
            const actions = { pair, onRemove: only ? removed : undefined };
            return (
              <Current
                key={symbol}
                live={live}
                price={price}
                {...actions}
                slot={slot}
                chartRole={
                  featuredCard === (symbol === picks[0])
                    ? undefined
                    : featuredCard
                      ? "featured"
                      : "secondary"
                }
                session={session}
                card={session ? reading.cards?.get(symbol) : undefined}
              />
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
