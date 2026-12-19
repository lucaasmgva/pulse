"use client";

import { useEffect, useId, useRef } from "react";
import { Card } from "@/components/ui/card";
import { change, formatPrice, geometry, limit } from "./series";

type Quote = {
  base: string;
  quote: string;
  close: number;
  open: number;
  samples: readonly number[];
  ageSeconds: number | null;
};
export type PriceCardProps = {
  mode: "Demo" | "Live";
  source: string;
  connection: string;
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
}: {
  samples: readonly number[];
  quote: string;
}) {
  const graph = geometry(samples);
  return (
    <figure className="min-w-0">
      {graph ? (
        <svg
          role="img"
          aria-label={`${graph.trend} across ${graph.count} observations. Low ${formatPrice(graph.low)}, high ${formatPrice(graph.high)} ${quote}.`}
          viewBox="0 0 320 80"
          preserveAspectRatio="none"
          className="h-20 w-full text-primary"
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
      ) : (
        <div className="grid h-20 place-items-center rounded-lg bg-background px-3 text-center text-sm text-muted-foreground">
          Not enough observations
        </div>
      )}
      <figcaption className="mt-2 text-sm text-muted-foreground">
        Session · {graph?.count ?? Math.min(samples.length, limit)} observed ·
        Last {limit} samples
      </figcaption>
    </figure>
  );
}

export function PriceCard({
  mode,
  connection,
  source,
  state,
  data,
}: PriceCardProps) {
  const id = useId();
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
    <article aria-labelledby={id} className="@container">
      <Card className="space-y-5 p-5 @lg:p-6">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id={id}
            className="text-xl font-semibold tracking-tight wrap-anywhere"
          >
            {data ? `${data.base} / ${data.quote}` : "Market price"}
          </h2>
          <span className="text-sm text-muted-foreground">
            {mode} · {source}
          </span>
        </header>
        {data ? (
          <div className="grid items-center gap-5 @lg:grid-cols-2">
            <div className="min-w-0">
              <p className="text-3xl font-semibold tracking-tight tabular-nums wrap-anywhere @lg:text-4xl">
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
                  {data.quote}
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
            <Sparkline samples={data.samples} quote={data.quote} />
          </div>
        ) : (
          <p
            className={
              state === "error" ? "text-loss" : "text-muted-foreground"
            }
          >
            {status[state]}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
          <span>Transport: {connection}</span>
          {data && (
            <span
              className={
                state === "fresh" ? "text-muted-foreground" : "text-caution"
              }
            >
              {status[state]} ·{" "}
              {data.ageSeconds === null
                ? "Unknown age"
                : `${data.ageSeconds}s ago`}
            </span>
          )}
        </div>
      </Card>
    </article>
  );
}
