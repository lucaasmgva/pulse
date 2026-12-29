"use client";

import { memo, useEffect, useRef, useState } from "react";
import { displayDecimal } from "../market/series";
import type { OrderBook } from "./decode";
import { limit, type Selection } from "./model";
import {
  bookLayout,
  depthWidth,
  type Phase,
  visibleBook,
} from "./presentation";

type Props = {
  active: Selection;
  phase: Phase;
  book?: OrderBook;
  ageSeconds?: number;
  compact?: boolean;
};

const Levels = memo(function Levels({
  book,
  side,
  layout,
}: {
  book: OrderBook;
  side: "Bids" | "Asks";
  layout: ReturnType<typeof bookLayout>;
}) {
  const buy = side === "Bids";
  const mirror = layout === "mirror";
  const columns = layout === "columns";
  const reversed = mirror && !buy;
  const { baseAsset, quoteAsset } = book.market;
  const levels = buy ? book.bids : book.asks;
  const rows = !buy && !mirror ? [...levels].reverse() : levels;
  const tone = buy ? "text-gain" : "text-loss";
  const priceHeader = <th scope="col">Price ({quoteAsset})</th>;
  return (
    <table className="w-full table-fixed border-separate border-spacing-y-px text-right text-sm [&_td]:px-1 [&_td]:py-0.5 [&_th]:px-1 [&_th]:py-0.5 [&_th]:font-medium">
      <caption className={`text-left font-bold ${tone}`}>{side}</caption>
      <thead className="text-xs text-muted-foreground">
        <tr>
          {!reversed && priceHeader}
          <th scope="col">Amount ({baseAsset})</th>
          {reversed && priceHeader}
          {columns && <th scope="col">Total ({baseAsset})</th>}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={columns ? 3 : 2} className="text-center">
              No {side.toLowerCase()}
            </td>
          </tr>
        )}
        {rows.map((row) => {
          const best = row === levels[0];
          const price = (
            <td
              className={`align-top ${tone} ${best ? "font-bold" : "font-medium"}`}
            >
              {displayDecimal(row.price, 2)}
              {best && (
                <span className="block text-xs">
                  Best {buy ? "bid" : "ask"}
                </span>
              )}
            </td>
          );
          const width = depthWidth(row.cumulative, book.scale);
          const color = buy
            ? "var(--color-gain-soft)"
            : "var(--color-loss-soft)";
          return (
            <tr
              key={row.price}
              style={{
                backgroundImage: `linear-gradient(to ${reversed ? "right" : "left"}, ${color} ${width}%, transparent ${width}%)`,
              }}
            >
              {!reversed && price}
              <td className="align-top">
                {displayDecimal(row.quantity)}
                {!columns && (
                  <span className="block text-xs">
                    Total {displayDecimal(row.cumulative)}
                  </span>
                )}
              </td>
              {reversed && price}
              {columns && (
                <td className="align-top">{displayDecimal(row.cumulative)}</td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
});

export function OrderBookPanel({
  active,
  phase,
  book,
  ageSeconds,
  compact = false,
}: Props) {
  const content = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = content.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const font = Number.parseFloat(getComputedStyle(element).fontSize);
      setWidth((entry.contentRect.width * 14) / font);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const snapshot = visibleBook(active, phase, book);
  const empty = snapshot && !snapshot.bids.length && !snapshot.asks.length;
  const stale = phase === "Delayed" || phase === "Disconnected";
  const status = !snapshot && phase === "Current" ? "Loading" : phase;
  const layout = snapshot && bookLayout(snapshot, width, compact);
  const mirrored = layout === "mirror";
  const age =
    ageSeconds !== undefined && Number.isFinite(ageSeconds) && ageSeconds >= 0
      ? `${Math.floor(ageSeconds)}s old`
      : "Age unknown";
  return (
    <section
      aria-label="Order book"
      className="min-w-0 rounded-xl bg-card p-3 text-sm tabular-nums shadow-sm wrap-anywhere"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Order Book</h2>
        <span className="rounded-lg bg-secondary-panel px-2 py-1 text-xs font-semibold">
          Top {limit}
        </span>
      </div>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2">
        <p className="font-medium">
          {active.symbol} · {active.source === "demo" ? "Simulated" : "Binance"}
        </p>
        <div
          className={`flex flex-wrap gap-x-2 ${stale || status === "Unavailable" ? "text-caution" : "text-muted-foreground"}`}
        >
          <span role="status">
            {status}
            {snapshot && stale && " · Stale snapshot"}
            {empty && " · No offers"}
          </span>
          {snapshot && <span>{age}</span>}
        </div>
      </div>
      <div ref={content} className="min-w-0">
        {snapshot && layout && !empty ? (
          <div
            className={
              mirrored
                ? "grid grid-cols-2 items-start gap-x-3 gap-y-2"
                : "space-y-2"
            }
          >
            <Levels
              book={snapshot}
              side={mirrored ? "Bids" : "Asks"}
              layout={layout}
            />
            <div
              className={`flex flex-wrap items-baseline justify-between gap-1 rounded-lg bg-secondary-panel px-2 py-1 ${mirrored ? "col-span-full row-start-1" : ""}`}
            >
              <span>Spread</span>
              <strong>
                {snapshot.spread === null
                  ? "Unavailable"
                  : `${displayDecimal(snapshot.spread, 2)} ${snapshot.market.quoteAsset}`}
              </strong>
            </div>
            <Levels
              book={snapshot}
              side={mirrored ? "Asks" : "Bids"}
              layout={layout}
            />
          </div>
        ) : (
          <p className="rounded-lg bg-secondary-panel p-4 text-center">
            {empty
              ? "No bids or asks available."
              : status === "Loading"
                ? "Waiting for offers…"
                : "No order book available."}
          </p>
        )}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Offers, not last traded prices. Bars show cumulative amounts.
      </p>
    </section>
  );
}
