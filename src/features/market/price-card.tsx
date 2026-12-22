"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Favorite } from "./favorite";
import { change, formatPrice, geometry, limit } from "./series";

type Quote = {
  close: number;
  open: number;
  samples: readonly number[];
  history?: { points?: readonly number[]; unavailable: boolean };
  ageSeconds: number | null;
};
export type PriceCardProps = {
  mode: "Demo" | "Live";
  source: string;
  pair: { symbol?: string; baseAsset: string; quoteAsset: string };
  onRemove?: () => void;
  favoriteDisabled?: boolean;
} & (
  | { state: "loading" | "empty" | "error"; data?: never }
  | { state: "fresh" | "quiet" | "stale" | "unknown"; data: Quote }
);
const status = {
  loading: "Waiting for a price…",
  empty: "No price available",
  error: "Unable to load price",
  fresh: "Recent update",
  quiet: "No recent updates",
  stale: "Last known price",
  unknown: "Freshness unknown",
};
const colors = {
  up: "text-gain",
  down: "text-loss",
  flat: "text-muted-foreground",
};
const direction = { up: "▲", down: "▼", flat: "—" };

function Sparkline({
  samples,
  quote,
  history,
}: Pick<Quote, "samples" | "history"> & { quote: string }) {
  const points = history?.points;
  const loading = history && !points && !history.unavailable;
  const graph = loading ? null : geometry(points ?? samples);
  return (
    <figure className="min-w-0">
      {graph ? (
        <svg
          role="img"
          aria-label={`${graph.trend} across ${graph.count} ${points ? "one-minute Binance candles" : "observations"}. Low ${formatPrice(graph.low)}, high ${formatPrice(graph.high)} ${quote}.`}
          viewBox="0 0 320 80"
          preserveAspectRatio="none"
          className="h-20 w-full rounded-lg bg-background text-primary"
        >
          <polyline
            points={graph.points}
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : loading ? (
        <div
          className="h-20 rounded-lg bg-muted-foreground/15"
          aria-hidden="true"
        />
      ) : (
        <div className="grid min-h-20 place-items-center rounded-lg bg-background px-3 text-center text-sm text-muted-foreground">
          {history ? "Waiting for session prices" : "Not enough observations"}
        </div>
      )}
      <figcaption className="mt-2 min-h-10 text-sm text-muted-foreground">
        {loading
          ? "Loading Binance candles…"
          : points
            ? `Binance · ${points.length} candles · 1m${history.unavailable ? " · Refresh unavailable" : ""}`
            : `${history ? "History unavailable · " : ""}Session · ${Math.min(samples.length, limit)} observed · Last ${limit} samples`}
      </figcaption>
    </figure>
  );
}

export function PriceCard({
  mode,
  pair,
  onRemove,
  favoriteDisabled,
  source,
  state,
  data,
}: PriceCardProps) {
  const label = `${pair.baseAsset} / ${pair.quoteAsset}`;
  const node = useRef<HTMLSpanElement>(null);
  const previous = useRef<number | undefined>(undefined);
  const lastGlow = useRef(-Infinity);
  const close = data?.close;
  useEffect(() => {
    const old = previous.current;
    previous.current = close;
    const el = node.current;
    if (
      !el ||
      state !== "fresh" ||
      old === undefined ||
      close === undefined ||
      old === close ||
      performance.now() - lastGlow.current < 1000 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    lastGlow.current = performance.now();
    el.classList.add("motion-safe:animate-tick");
  }, [close, state]);
  const move = data && change(data.open, data.close);
  return (
    <article
      aria-label={label}
      className="@container h-full min-w-0 tabular-nums wrap-anywhere"
    >
      <Card className="flex h-full flex-col gap-4 p-4 @sm:p-5">
        {pair.symbol ? (
          <header className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2">
            <Favorite
              symbol={pair.symbol}
              label={label}
              onRemove={onRemove}
              iconOnly
              disabled={favoriteDisabled}
            />
            <h3 className="text-lg font-semibold tracking-tight @sm:text-xl">
              <Link
                tabIndex={0}
                prefetch={false}
                href={`/coin/${pair.symbol}`}
                aria-label={`Details ${label}`}
                className="flex min-h-11 items-center rounded-lg text-primary underline decoration-1 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {label}
              </Link>
            </h3>
          </header>
        ) : (
          <h3 className="text-lg font-semibold">{label}</h3>
        )}
        {data ? (
          <div className="grid min-h-52 flex-auto items-center gap-4 @lg:min-h-32 @lg:grid-cols-2">
            <div className="min-w-0">
              <p className="text-3xl leading-snug font-semibold tracking-tight tabular-nums wrap-anywhere @lg:text-4xl @lg:leading-snug">
                <span
                  ref={node}
                  onAnimationEnd={(e) =>
                    e.currentTarget.classList.remove("motion-safe:animate-tick")
                  }
                  className="rounded-lg"
                >
                  {formatPrice(data.close)}
                </span>{" "}
                <span className="text-base text-muted-foreground">
                  {pair.quoteAsset}
                </span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {move ? (
                  <strong className={colors[move.direction]}>
                    <span aria-hidden="true">{direction[move.direction]} </span>
                    {move.label}
                  </strong>
                ) : (
                  "Unavailable"
                )}{" "}
                · Rolling 24h
              </p>
            </div>
            <Sparkline
              samples={data.samples}
              quote={pair.quoteAsset}
              history={data.history}
            />
          </div>
        ) : (
          <div className="grid min-h-52 flex-1 place-items-center rounded-lg bg-background p-4 text-center @lg:min-h-32">
            <p
              className={
                state === "error" ? "text-loss" : "text-muted-foreground"
              }
            >
              {status[state]}
            </p>
          </div>
        )}
        <footer className="flex min-h-14 flex-col flex-wrap justify-between gap-1 border-t border-border pt-3 text-sm text-muted-foreground @lg:flex-row">
          <span>
            {mode} · {source}
          </span>
          {data && (
            <span
              className={
                state === "fresh" ? "text-muted-foreground" : "text-caution"
              }
            >
              {status[state]} ·{" "}
              {data.ageSeconds === null
                ? "Unknown age"
                : `Received ${data.ageSeconds}s ago`}
            </span>
          )}
        </footer>
      </Card>
    </article>
  );
}
