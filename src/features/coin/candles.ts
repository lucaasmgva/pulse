import { type FeedEvent, normalize } from "../feed/contracts";
import { profiles } from "../feed/demo";
import { HistoryFailure, respectLimit, restDeadline } from "./history-access";

export type Candle = Extract<FeedEvent, { kind: "candle" }>;
export type Interval = Candle["interval"];
export const spans = { "1m": 60000, "5m": 300000 };
export const cap = 120;
export const epoch = Date.UTC(2026, 0, 1);
export function pairFor(symbol: string) {
  const match = /^DEMO([1-9]\d{0,2})USDT$/.exec(symbol);
  if (!match || Number(match[1]) > profiles.burst.symbols) return null;
  return {
    symbol,
    baseAsset: `DEMO${match[1]}`,
    quoteAsset: "USDT",
    status: "TRADING",
  };
}
export function decode(
  symbol: string,
  interval: Interval,
  text: string,
  stream = false,
  livePair?: Candle["market"],
) {
  const pair = livePair ?? pairFor(symbol);
  if (!pair || pair.symbol !== symbol) throw Error("Unknown market");
  const origin = {
    source: livePair ? "binance" : "demo",
    generation: 1,
  } as const;
  const batch = normalize(
    {
      ...origin,
      text,
      receivedMs: 0,
      channel: stream
        ? { type: "stream" }
        : { type: "history", symbol, interval },
    },
    origin,
    new Map([[symbol, pair]]),
  );
  if (batch.error || batch.items.length > cap)
    throw Error("Invalid candle batch");
  return batch.items.map((item) => {
    if (
      !("event" in item) ||
      item.event.kind !== "candle" ||
      item.event.interval !== interval
    )
      throw Error("Invalid candle");
    return item.event;
  });
}
// Only the demo adapter guarantees increasing revisions per opening and final REST rows.
export function merge(rows: readonly Candle[], updates: readonly Candle[]) {
  const result = new Map(rows.map((c) => [c.openMs, c]));
  const first = rows[0] ?? updates[0];
  for (const c of updates) {
    if (
      c.market.symbol !== first.market.symbol ||
      c.interval !== first.interval
    )
      continue;
    const prior = result.get(c.openMs);
    if (
      prior?.closed ||
      (prior && !c.closed && (c.eventMs ?? -1) <= (prior.eventMs ?? -1))
    )
      continue;
    result.set(c.openMs, c);
  }
  return [...result.values()].sort((a, b) => a.openMs - b.openMs).slice(-cap);
}
export function gapBefore(rows: readonly Candle[], i: number) {
  const prev = rows[i - 1];
  return !!prev && (!prev.closed || prev.closeMs + 1 !== rows[i].openMs);
}

export async function liveHistory(
  pair: Candle["market"] | undefined,
  interval: Interval,
  signal: AbortSignal,
  count = cap,
) {
  if (!pair) throw Error("Unknown market");
  const params = new URLSearchParams({
    symbol: pair.symbol,
    interval,
    limit: String(count),
  });
  signal.throwIfAborted();
  if (restDeadline() > Date.now()) throw new HistoryFailure("Requests paused");
  if (navigator.onLine === false)
    throw new HistoryFailure("Network unavailable");
  const timeout = AbortSignal.timeout(5000);
  let text: string;
  try {
    const response = await fetch(
      `https://data-api.binance.vision/api/v3/klines?${params}`,
      {
        signal: AbortSignal.any([signal, timeout]),
        cache: "no-store",
        redirect: "error",
      },
    );
    respectLimit(response);
    if (response.status === 429 || response.status === 418)
      throw new HistoryFailure("Requests paused");
    if (response.status === 408) throw new HistoryFailure("Request timed out");
    if (response.status >= 500) throw new HistoryFailure("Service unavailable");
    if (!response.ok || Number(response.headers.get("Age") ?? 0) !== 0)
      throw Error("History unavailable");
    text = await response.text();
    signal.throwIfAborted();
  } catch (error) {
    signal.throwIfAborted();
    if (
      timeout.aborted ||
      (error instanceof Error && error.name === "TimeoutError")
    )
      throw new HistoryFailure("Request timed out");
    if (error instanceof TypeError)
      throw new HistoryFailure("Network unavailable");
    throw error;
  }
  if (text.length > 128000) throw Error("History too large");
  const rows = decode(pair.symbol, interval, text, false, pair);
  if (
    !rows.length ||
    rows.length > count ||
    rows.some((r, i) => i > 0 && r.openMs <= rows[i - 1].openMs)
  )
    throw Error("Ambiguous history");
  // Only the next opening proves that a REST candle has ended.
  return rows.map((r, i) => ({
    ...r,
    closed: i < rows.length - 1 ? true : null,
  }));
}
