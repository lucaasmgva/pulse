"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef } from "react";
import { Card } from "@/components/ui/card";
import { assetTone, Monogram, QuoteDigits } from "./asset";
import { ChartCursor, ChartHint } from "./chart-cursor";
import { Favorite } from "./favorite";
import { Movement } from "./movement";
import { formatPrice, geometry, limit } from "./series";

type Quote = {
  close: number;
  open: number;
  samples: readonly number[];
  history?: {
    points?: readonly number[];
    unavailable: boolean;
    recovery?: { retry: () => void; disabled: boolean; message: string };
  };
  ageSeconds: number | null;
};
export type PriceCardProps = {
  mode: "Demo" | "Live";
  source: string;
  pair: { symbol?: string; baseAsset: string; quoteAsset: string };
  onRemove?: () => void;
  favoriteDisabled?: boolean;
  highlighted?: boolean;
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

function Sparkline({
  label,
  samples,
  quote,
  history,
}: Pick<Quote, "samples" | "history"> & { quote: string; label: string }) {
  const gradient = useId();
  const points = history?.points;
  const recovery = history?.recovery;
  const reason = useId();
  const figure = useRef<HTMLElement>(null);
  const retryRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    return () => {
      if (document.activeElement === button)
        figure.current?.focus({ preventScroll: true });
    };
  }, []);
  const loading = history && !points && !history.unavailable;
  const graph = loading ? null : geometry(points ?? samples);
  return (
    <figure
      ref={figure}
      tabIndex={-1}
      className="z-2 min-w-0 focus-visible:outline-2 focus-visible:outline-ring"
    >
      {graph ? (
        <div className="spark relative">
          <svg
            role="img"
            aria-label={`${graph.trend} across ${graph.count} ${points ? "one-minute Binance candles" : "observations"}. Low ${formatPrice(graph.low)}, high ${formatPrice(graph.high)} ${quote}.`}
            viewBox="0 0 320 80"
            preserveAspectRatio="none"
            className="block h-28 w-full"
          >
            <defs>
              <linearGradient
                id={gradient}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
                gradientUnits="objectBoundingBox"
              >
                <stop stopColor="currentColor" stopOpacity="0.48" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon
              points={`4,80 ${graph.points} 316,80`}
              fill={`url(#${gradient})`}
            />
            <polyline
              points={graph.points}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <ChartCursor
            label={`Inspect ${label}`}
            count={graph.count}
            nearest={graph.nearest}
            describe={(i) =>
              `${points ? "Candle" : "Sample"} ${i + 1} of ${graph.count}, ${formatPrice(graph.position(i).value)} ${quote}`
            }
          >
            {(i) => {
              const { x, y, value } = graph.position(i);
              return (
                <ChartHint
                  left={x / 320}
                  top={y / 80}
                  price={`${formatPrice(value)} ${quote}`}
                />
              );
            }}
          </ChartCursor>
        </div>
      ) : loading ? (
        <div
          className="h-28 rounded-lg bg-muted-foreground/15"
          aria-hidden="true"
        />
      ) : (
        <div className="grid min-h-28 place-items-center rounded-lg bg-muted-foreground/5 px-1 text-center text-xs text-muted-foreground">
          {history ? "Waiting for session prices" : "Not enough observations"}
        </div>
      )}
      <figcaption className="mt-1 min-h-8 text-xs text-muted-foreground">
        {loading
          ? "Loading Binance candles…"
          : points
            ? `Binance · ${points.length} candles · 1m${history.unavailable ? " · Refresh unavailable" : ""}`
            : `${history ? "History unavailable · " : ""}Session · ${Math.min(samples.length, limit)} observed · Last ${limit} samples`}
        {recovery && (
          <span className="flex flex-wrap items-center gap-x-2">
            <span id={reason}>{recovery.message}</span>
            <button
              type="button"
              className="min-h-11 rounded-md px-1 font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-disabled:text-muted-foreground"
              aria-describedby={reason}
              ref={retryRef}
              aria-disabled={recovery.disabled}
              onClick={() => {
                if (!recovery.disabled) recovery.retry();
              }}
            >
              Retry history
            </button>
          </span>
        )}
      </figcaption>
    </figure>
  );
}

export function PriceCard({
  mode,
  pair,
  onRemove,
  favoriteDisabled,
  highlighted,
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
  return (
    <article
      aria-label={label}
      data-tone={highlighted ? "featured" : assetTone(pair.baseAsset)}
      className="@container h-full min-w-0 tabular-nums wrap-anywhere"
    >
      <Card className="relative isolate flex h-full flex-col gap-3 p-4 @sm:p-5">
        {pair.symbol ? (
          <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 [&>button]:z-2">
            <Monogram base={pair.baseAsset} />
            <Favorite
              symbol={pair.symbol}
              label={label}
              onRemove={onRemove}
              iconOnly
              disabled={favoriteDisabled}
            />
            <h3 className="col-start-2 row-start-1 text-lg font-semibold tracking-tight @sm:text-xl">
              <Link
                tabIndex={0}
                prefetch={false}
                href={`/coin/${pair.symbol}`}
                aria-label={`Details ${label}`}
                className="flex min-h-11 flex-wrap items-center gap-x-1 rounded-lg after:absolute after:inset-0 after:z-1 after:rounded-xl hover:text-primary hover:underline hover:after:ring-1 hover:after:ring-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {pair.baseAsset}{" "}
                <span className="text-sm font-medium text-muted-foreground">
                  / {pair.quoteAsset}
                </span>
              </Link>
            </h3>
          </header>
        ) : (
          <h3 className="text-lg font-semibold">{label}</h3>
        )}
        {data ? (
          <div className="quote-body grid min-h-52 flex-auto items-center gap-3 @lg:grid-cols-2">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <p className="quote-value text-4xl leading-snug font-bold tracking-tight tabular-nums wrap-anywhere">
                <span
                  ref={node}
                  onAnimationEnd={(e) =>
                    e.currentTarget.classList.remove("motion-safe:animate-tick")
                  }
                  className="rounded-lg"
                >
                  <QuoteDigits formatted={formatPrice(data.close)} />
                </span>{" "}
                <span className="text-base text-muted-foreground">
                  {pair.quoteAsset}
                </span>
              </p>
              <Movement open={data.open} close={data.close} />
            </div>
            <Sparkline
              label={label}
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
                ? "Age unknown"
                : data.ageSeconds < 1
                  ? "Just received"
                  : `Received ${data.ageSeconds}s ago`}
            </span>
          )}
        </footer>
      </Card>
    </article>
  );
}
