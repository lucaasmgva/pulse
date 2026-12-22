"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import { Button } from "@/components/ui/button";
import { z } from "../../lib/validation";
import { AlertShortcut } from "../alerts/shortcut";
import { type Dashboard, decodeSnapshot } from "../feed/dashboard-data";
import { Favorite, WatchlistWarning } from "../market/favorite";
import type { Session } from "../market/screen";
import { formatPrice } from "../market/series";
import {
  type Candle,
  cap,
  decode,
  epoch,
  gapBefore,
  type Interval,
  liveHistory,
  merge,
  pairFor,
  spans,
} from "./candles";
import { observation } from "./fixture";

const loadPlot = () => import("./plot");
type Chart =
  Awaited<ReturnType<typeof loadPlot>>["default"] | "loading" | "failed" | null;
const price = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const time = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
type ChartSession = Session &
  (
    | {
        live: true;
        observe: (
          symbol: string,
          interval: Interval,
          receive: (c: Candle) => void,
        ) => () => void;
      }
    | { live?: false; seed: number }
  );
type Selection = {
  session: ChartSession;
  symbol: string;
  paused: boolean;
  generation: number;
};
const envelope = z.object({
  source: z.literal("demo"),
  symbol: z.string(),
  seed: z.number(),
  interval: z.string(),
  cursor: z.number(),
  rows: z.array(z.unknown()).max(cap),
});
async function load(
  symbol: string,
  interval: Interval,
  seed: number,
  cursor: number,
  signal: AbortSignal,
) {
  const params = new URLSearchParams({
    symbol,
    interval,
    seed: String(seed),
    cursor: String(cursor),
    limit: String(cap),
  });
  const response = await fetch(`/api/klines?${params}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(2500)]),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok || Number(response.headers.get("Age") ?? 0) !== 0)
    throw Error("History unavailable");
  const text = await response.text();
  if (text.length > 128000) throw Error("History too large");
  const body = envelope.parse(JSON.parse(text));
  if (
    body.symbol !== symbol ||
    body.interval !== interval ||
    body.seed !== seed ||
    body.cursor !== cursor
  )
    throw Error("History mismatch");
  const rows = decode(symbol, interval, JSON.stringify(body.rows));
  const end = epoch + cursor * spans[interval];
  if (new Set(rows.map((r) => r.openMs)).size !== rows.length)
    throw Error("Ambiguous history");
  if (
    rows.some((r) => r.closeMs >= end || r.openMs < end - cap * spans[interval])
  )
    throw Error("Unexpected history window");
  return rows.map((r) => ({ ...r, closed: true }));
}

function Series({
  session,
  symbol,
  interval,
  paused,
  generation,
  chart: Plot,
  toggle,
}: { interval: Interval; chart: Chart; toggle: () => void } & Selection) {
  const visible = typeof Plot === "function";
  const seed = session.live ? undefined : session.seed;
  const [cursor, setCursor] = useState(() =>
    session.live ? 0 : Math.floor(session.elapsed() / spans[interval]),
  );
  const [events, setEvents] = useState<Candle[]>([]);
  const [last, setLast] = useState<number | null>(null);
  const [short, setShort] = useState(false);
  const history = useQuery({
    queryKey: [
      session.live ? "binance" : "demo",
      symbol,
      interval,
      seed,
      // The deferred first dial reports generation 1 after the initial render.
      session.live ? Math.max(1, generation) : generation,
      cursor,
    ],
    queryFn: ({ signal }): Promise<Candle[]> =>
      session.live
        ? liveHistory(
            session.catalog.find((p) => p.symbol === symbol),
            interval,
            signal,
          )
        : load(symbol, interval, session.seed, cursor, signal),
    enabled: session.live || !paused,
    retry: false,
    staleTime: 30000,
    gcTime: 0,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
  useEffect(() => {
    if (paused) return;
    if (session.live)
      return session.observe(symbol, interval, (candle) => {
        setEvents((old) => merge(old, [candle]));
        setLast(session.elapsed());
      });
    const demoSeed = session.seed;
    let previous: number | undefined;
    function receive() {
      if (document.hidden) return;
      const now = session.elapsed(),
        index = Math.floor(now / spans[interval]);
      const updates = [observation(symbol, interval, demoSeed, now)];
      if (previous !== undefined && previous + 1 === index)
        updates.unshift(observation(symbol, interval, demoSeed, now, true));
      previous = index;
      setCursor(index);
      setEvents((old) => merge(old, updates).slice(-2));
      setLast(now);
    }
    receive();
    const timer = setInterval(receive, 2000);
    return () => clearInterval(timer);
  }, [session, symbol, interval, paused]);
  const rows = useMemo(
    () => merge(history.data ?? [], events),
    [history.data, events],
  );
  const windowRows = useMemo(
    () => (short ? rows.slice(-24) : rows),
    [short, rows],
  );
  const first = windowRows[0],
    latest = windowRows.at(-1);
  const gaps = rows.some((_, i) => gapBefore(rows, i));
  const age = useSyncExternalStore(session.subscribeAge, () =>
    last === null ? null : Math.floor((session.elapsed() - last) / 1000),
  );
  const stale = paused || age === null || age >= 4;
  return (
    <section
      aria-label="Candle history"
      className="min-h-48 min-w-0 space-y-4 tabular-nums wrap-anywhere"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          aria-pressed={visible}
          aria-disabled={Plot === "loading"}
          onClick={toggle}
        >
          {visible
            ? "Hide chart"
            : Plot === "loading"
              ? "Loading chart…"
              : Plot === "failed"
                ? "Retry chart"
                : "Show chart"}
        </Button>
        <Button
          type="button"
          aria-pressed={short}
          onClick={() => setShort(!short)}
        >
          {short ? "Full window" : "Last 24 candles"}
        </Button>
      </div>
      {history.isFetching && <p>Loading history…</p>}
      {history.isError && (
        <div>
          <p>History unavailable. Displaying observed candles only.</p>
          <Button
            type="button"
            disabled={paused}
            onClick={() => void history.refetch()}
          >
            Retry history
          </Button>
        </div>
      )}
      {gaps && (
        <p className="text-caution">
          Gap in candle history. Missing prices are not estimated.
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {session.live ? "Binance candles" : "Simulated candles"} · {interval} ·{" "}
        {stale ? "No recent updates" : "Streaming"} ·{" "}
        {age === null ? "Unknown age" : `${age}s since observation`}
      </p>
      {first && latest ? (
        <>
          <p data-testid="summary" className="font-medium">
            {windowRows.length} candles · {time.format(first.openMs)} –{" "}
            {time.format(latest.openMs)} UTC ·{" "}
            {latest.closed === null
              ? "Unconfirmed"
              : latest.closed
                ? "Closed"
                : "Open"}{" "}
            candle close{" "}
            {session.live
              ? formatPrice(Number(latest.close))
              : price.format(Number(latest.close))}{" "}
            USDT ·{" "}
            {Number(latest.close) > Number(first.close)
              ? "Up"
              : Number(latest.close) < Number(first.close)
                ? "Down"
                : "Flat"}{" "}
            from first close
          </p>
          {Plot !== null &&
            (visible ? (
              <Plot rows={windowRows} live={!!session.live} />
            ) : (
              <div className="grid min-h-80 place-items-center rounded-lg bg-background p-4 text-center text-muted-foreground">
                {Plot === "failed" && (
                  <p>
                    Chart unavailable. Candle values are still available below.
                  </p>
                )}
              </div>
            ))}
          <details>
            <summary className="cursor-pointer py-3 text-primary">
              Latest candle values
            </summary>
            <p>
              Open {latest.open} · High {latest.high} · Low {latest.low} · Close{" "}
              {latest.close} USDT
            </p>
          </details>
        </>
      ) : (
        <p className="grid min-h-80 place-items-center rounded-lg bg-background p-4 text-muted-foreground">
          {history.isFetching
            ? "Waiting for candles…"
            : "No candles available."}
        </p>
      )}
    </section>
  );
}

function quote(close: string, live: boolean) {
  return `${live ? formatPrice(Number(close)) : price.format(Number(close))} USDT`;
}

export function InitialDetail({
  snapshot,
  symbol,
}: {
  snapshot: Dashboard;
  symbol: string;
}) {
  const live = snapshot.source === "binance";
  const row = decodeSnapshot(snapshot).find(
    (item) => item.market.symbol === symbol,
  );
  return (
    <section
      aria-label="Market snapshot"
      className="min-h-[44rem] min-w-0 space-y-5 rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <div>
        <p className="text-sm text-muted-foreground">
          {live ? "Binance" : "Demo"} · Last market price
        </p>
        <p className="text-3xl font-semibold">
          {row ? quote(row.close, live) : "Unavailable"}
        </p>
        <p className="text-sm text-muted-foreground">
          {row ? "Snapshot · Unknown age" : "Waiting for price data"}
        </p>
      </div>
      <p>Loading market detail…</p>
      <div
        aria-hidden="true"
        className="h-72 rounded-lg bg-muted-foreground/10"
      />
    </section>
  );
}

export function Detail(props: Selection) {
  const { session, symbol } = props;
  const [client] = useState(() => new QueryClient());
  const [chart, setChart] = useState<Chart>("loading");
  useEffect(() => {
    if (chart !== "loading") return;
    let active = true;
    void loadPlot().then(
      (module) => {
        if (active) setChart(() => module.default);
      },
      () => {
        if (active) setChart("failed");
      },
    );
    return () => {
      active = false;
    };
  }, [chart]);
  function toggle() {
    setChart(typeof chart === "function" ? null : "loading");
  }
  const [interval, setIntervalValue] = useState<Interval>("1m");
  const select = session.view.select(symbol);
  const close = useStore(session.view, (s) => select(s)?.close);
  const age = useSyncExternalStore(session.subscribeAge, () =>
    session.freshness(symbol),
  );
  const covered = session.catalog.find((p) => p.symbol === symbol);
  const pair = covered ?? (!session.live && pairFor(symbol));
  return (
    <section
      aria-label="Market detail"
      className="min-h-[44rem] min-w-0 space-y-5 rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {session.live ? "Binance" : "Demo"} · Last market price
          </p>
          <p className="text-3xl font-semibold">
            {close ? quote(close, !!session.live) : "Unavailable"}
          </p>
          <p className="text-sm text-muted-foreground">
            {covered ? age : "Switch to Burst for this pair’s price stream."}
          </p>
          {pair && pair.status === "TRADING" && (
            <Favorite
              symbol={symbol}
              label={`${pair.baseAsset} / ${pair.quoteAsset}`}
            />
          )}
          {covered?.status === "TRADING" && <AlertShortcut symbol={symbol} />}
          <WatchlistWarning />
        </div>
        <fieldset className="flex gap-2">
          <legend className="mb-2 text-sm">Candle interval</legend>
          {(["1m", "5m"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              aria-pressed={interval === value}
              onClick={() => setIntervalValue(value)}
            >
              {interval === value && <span aria-hidden="true">✓</span>}
              {value}
            </Button>
          ))}
        </fieldset>
      </div>
      <h2 className="text-xl font-semibold">Candle closes · USDT</h2>
      <QueryClientProvider client={client}>
        <Series
          key={interval}
          {...props}
          interval={interval}
          chart={chart}
          toggle={toggle}
        />
      </QueryClientProvider>
    </section>
  );
}
