"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import {
  type Dashboard,
  decodeSnapshot,
  featured,
} from "../feed/dashboard-data";
import type { Reading, startDemo } from "../feed/diagnostic-session";
import { PriceCard } from "./price-card";
import { createWatchlist } from "./watchlist";

type Session = ReturnType<typeof startDemo>;
type Pair = Dashboard["catalog"][number];
const samples: readonly number[] = [];
const common = { mode: "Demo", source: "Simulated feed" } as const;
function Current({
  pair,
  session,
  card,
  connection,
}: {
  pair: Pair;
  session: Session;
  card: Reading["card"];
  connection: string;
}) {
  const select = session.view.select(pair.symbol);
  const close = useStore(session.view, (s) => select(s)?.close);
  const open = useStore(session.view, (s) => select(s)?.open);
  if (!close || !open)
    return <PriceCard {...common} connection={connection} state="empty" />;
  return (
    <PriceCard
      {...common}
      source={card?.samples.length ? "Simulated feed" : "Simulated snapshot"}
      connection={connection}
      state={card?.state ?? "unknown"}
      data={{
        base: pair.baseAsset,
        quote: pair.quoteAsset,
        open: Number(open),
        close: Number(close),
        samples: card?.samples ?? samples,
        ageSeconds: card?.ageSeconds ?? 0,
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
  const [prefs] = useState(() => createWatchlist(() => setWarning(true)));
  const favorites = useStore(prefs, (s) => s.symbols);
  const [only, setOnly] = useState(false);
  const filter = useRef<HTMLButtonElement>(null);
  const [initial] = useState(() => decodeSnapshot(snapshot));
  useEffect(() => {
    void prefs.persist.rehydrate();
  }, [prefs]);
  const visible = featured.filter((key) => !only || favorites.includes(key));
  return (
    <section aria-labelledby="overview" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">
            Demo · Spot markets
          </p>
          <h2 id="overview" className="text-3xl font-semibold tracking-tight">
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
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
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
                  session={session}
                  card={reading.cards?.get(symbol)}
                  connection={reading.connection}
                />
              ) : price ? (
                <PriceCard
                  {...common}
                  source="Simulated snapshot"
                  connection="Connecting"
                  state="unknown"
                  data={{
                    base: pair.baseAsset,
                    quote: pair.quoteAsset,
                    close: Number(price.close),
                    open: Number(price.open),
                    samples,
                    ageSeconds: Math.floor((snapshot.ageMs ?? 0) / 1000),
                  }}
                />
              ) : (
                <PriceCard {...common} connection="Connecting" state="empty" />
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
      <p className="text-sm text-muted-foreground">
        {reading.sync ?? "Server snapshot"} · Simulated data only. Each chart
        shows session observations, not 24 hours of history.
      </p>
    </section>
  );
}
