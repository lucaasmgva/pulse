"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useStore } from "zustand";
import { Button } from "@/components/ui/button";
import { z } from "../../lib/validation";
import { AlertShortcut } from "../alerts/shortcut";
import { comparePrice } from "../feed/contracts";
import {
  type Dashboard,
  decodeSnapshot,
  featured,
} from "../feed/dashboard-data";
import { assetTone, QuoteDigits } from "../market/asset";
import { Favorite, WatchlistWarning } from "../market/favorite";
import { Movement } from "../market/movement";
import type { Session } from "../market/screen";
import { displayDecimal } from "../market/series";
import { highlights } from "../market/watchlist";
import type { WatchDepth } from "../orderbook/live-panel";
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
import { useDetailLayout } from "./detail-layout";
import { observation } from "./fixture";
import { HistoryFailure, watchAccess } from "./history-access";

const DemoPanel = lazy(() => import("../orderbook/demo-panel"));
const LivePanel = lazy(() => import("../orderbook/live-panel"));

const loadPlot = () => import("./plot");
type Chart =
  Awaited<ReturnType<typeof loadPlot>>["default"] | "loading" | "failed" | null;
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
  disconnected?: boolean;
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
  active,
  session,
  symbol,
  interval,
  paused,
  generation,
  chart: Plot,
  candles,
  toggle,
  short,
}: {
  interval: Interval;
  chart: Chart;
  active: boolean;
  candles: boolean;
  toggle: () => void;
  short: boolean;
} & Selection) {
  const visible = typeof Plot === "function";
  const seed = session.live ? undefined : session.seed;
  const [cursor, setCursor] = useState(() =>
    session.live ? 0 : Math.floor(session.elapsed() / spans[interval]),
  );
  const [events, setEvents] = useState<Candle[]>([]);
  const [last, setLast] = useState<number | null>(null);
  const [blocked, setBlocked] = useState("");
  useEffect(
    () => (session.live ? watchAccess(setBlocked) : undefined),
    [session],
  );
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
    enabled: session.live || (active && !paused),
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
  const trend = first && latest ? comparePrice(latest.close, first.close) : 0;
  const gaps = rows.some((_, i) => gapBefore(rows, i));
  const age = useSyncExternalStore(session.subscribeAge, () =>
    last === null ? null : Math.floor((session.elapsed() - last) / 1000),
  );
  const stale = paused || age === null || age >= 4;
  if (!active) return null;
  return (
    <section
      aria-label="Candle history"
      className="min-h-48 min-w-0 space-y-1 tabular-nums wrap-anywhere @md:space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="flex min-h-11 flex-col justify-center @md:min-h-12">
          <h2 className="text-base font-bold @md:text-xl">
            {candles ? "Candles" : "Candle closes"} · USDT
          </h2>
          {history.isFetching && <p className="leading-5">Loading history…</p>}
        </div>
        <Button
          type="button"
          className="min-h-11 border-transparent bg-transparent px-2 text-sm text-primary"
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
      </div>
      {history.isError && (
        <div>
          <p>History unavailable. Displaying observed candles only.</p>
          {session.live && blocked && <p>{blocked}</p>}
          {(!session.live || history.error instanceof HistoryFailure) && (
            <Button
              type="button"
              disabled={
                paused || history.isFetching || (session.live && !!blocked)
              }
              onClick={() => void history.refetch({ cancelRefetch: false })}
            >
              Retry history
            </Button>
          )}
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
        {age === null ? "Age unknown" : `${age}s since observation`}
      </p>
      {first && latest ? (
        <>
          {Plot !== null &&
            (visible ? (
              <Plot rows={windowRows} live={!!session.live} candles={candles} />
            ) : (
              <div className="grid h-80 place-items-center rounded-lg bg-background p-4 text-center text-muted-foreground @2xl:h-96">
                {Plot === "failed" && (
                  <p>
                    Chart unavailable. Candle values are still available below.
                  </p>
                )}
              </div>
            ))}
          <p data-testid="summary" className="text-sm font-medium">
            {windowRows.length} candles · {time.format(first.openMs)} –{" "}
            {time.format(latest.openMs)} UTC ·{" "}
            {latest.closed === null
              ? "Unconfirmed"
              : latest.closed
                ? "Closed"
                : "Open"}{" "}
            candle close {displayDecimal(latest.close, 2)} USDT ·{" "}
            {trend > 0 ? "Up" : trend < 0 ? "Down" : "Flat"} from first close
          </p>
          <section aria-label="Latest candle values" className="space-y-3 pt-3">
            <h3 className="font-semibold">Latest candle values · USDT</h3>
            <dl className="grid grid-cols-2 gap-4 rounded-xl bg-secondary-panel p-4 text-center shadow-sm @2xl:grid-cols-4">
              {[
                ["Open", latest.open, "text-asset-amber"],
                ["High", latest.high, "text-asset-violet"],
                ["Low", latest.low, "text-primary"],
                ["Close", latest.close, "text-asset-teal"],
              ].map(([name, value, tone]) => (
                <div key={name} className="min-w-0">
                  <dt className="text-sm text-muted-foreground">{name}</dt>
                  <dd
                    className={`mt-1 text-lg font-bold tabular-nums wrap-anywhere ${tone}`}
                  >
                    {displayDecimal(value, 2)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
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

function MarketQuote({
  close,
  open,
  live,
  age,
}: {
  close?: string;
  open?: string;
  live: boolean;
  age: string;
}) {
  return (
    <div className="grid min-w-0 justify-items-center gap-1 text-center tabular-nums wrap-anywhere @4xl:justify-items-start @4xl:text-left">
      <p className="text-sm text-muted-foreground">
        {live ? "Binance" : "Demo"} · Last market price
      </p>
      <p className="text-5xl font-bold tracking-tight">
        {close ? (
          <>
            <QuoteDigits formatted={displayDecimal(close, 2)} />{" "}
            <span className="text-base text-muted-foreground">USDT</span>
          </>
        ) : (
          "Unavailable"
        )}
      </p>
      {open && close && <Movement open={Number(open)} close={Number(close)} />}
      <p className="text-sm text-muted-foreground">{age}</p>
    </div>
  );
}

function useDetailTone(
  catalog: Readonly<Dashboard["catalog"]>,
  live: boolean,
  symbol: string,
  base?: string,
) {
  const role = useSearchParams().get("chart");
  const leader = useMemo(() => {
    if (!live) return featured[0];
    const trading = catalog.filter((p) => p.status === "TRADING");
    return highlights(new Set(trading.map((p) => p.symbol)))[0];
  }, [catalog, live]);
  const isFeatured =
    role === "featured" || (role !== "secondary" && leader === symbol);
  return isFeatured || !base ? "featured" : assetTone(base);
}

export function InitialDetail({
  title,
  snapshot,
  symbol,
}: {
  title: ReactNode;
  snapshot: Dashboard;
  symbol: string;
}) {
  const live = snapshot.source === "binance";
  const pair = live
    ? snapshot.catalog.find((p) => p.symbol === symbol)
    : pairFor(symbol);
  const tone = useDetailTone(snapshot.catalog, live, symbol, pair?.baseAsset);
  const row = decodeSnapshot(snapshot).find(
    (item) => item.market.symbol === symbol,
  );
  return (
    <section
      aria-label="Market snapshot"
      className={live ? "detail-layout" : "detail-layout demo-detail"}
      data-tone={tone}
    >
      <div className="col-span-full min-w-0">{title}</div>
      <MarketQuote
        live={live}
        open={row?.open}
        close={row?.close}
        age={row ? "Snapshot · Age unknown" : "Waiting for price data"}
      />
      <div>
        <p>Loading market detail…</p>
        <div
          aria-hidden="true"
          className="mt-4 h-72 rounded-lg bg-muted-foreground/10"
        />
      </div>
    </section>
  );
}

export function Detail({
  title,
  watchDepth,
  ...props
}: Selection & { title: ReactNode; watchDepth?: WatchDepth }) {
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
  const chartOnly = !!session.live && !watchDepth;
  const layout = useDetailLayout(chartOnly);
  const panel = layout.chart;
  const chartPanel = layout.panel(0);
  const bookPanel = layout.panel(1);
  const [candles, setCandles] = useState(false);
  // Null means the initial Line window, not an explicit choice of 120.
  const [short, setShort] = useState<boolean | null>(null);
  function showCandles() {
    if (short === null)
      setShort((panel.current?.clientWidth ?? Infinity) < 512);
    setCandles(true);
  }
  const select = session.view.select(symbol);
  const tick = useStore(session.view, select);
  const age = useSyncExternalStore(session.subscribeAge, () =>
    session.freshness(symbol),
  );
  const covered = session.catalog.find((p) => p.symbol === symbol);
  const pair = covered ?? (!session.live && pairFor(symbol));
  const tone = useDetailTone(
    session.catalog,
    !!session.live,
    symbol,
    pair ? pair.baseAsset : undefined,
  );
  return (
    <section
      aria-label="Market detail"
      ref={layout.root}
      data-wide={!chartOnly && !layout.compact}
      className={
        chartOnly
          ? "detail-layout"
          : "detail-layout demo-detail @container/detail"
      }
      data-tone={tone}
    >
      <div className="col-span-full flex min-w-0 items-start justify-between gap-2">
        {title}
        {pair && pair.status === "TRADING" && (
          <Favorite
            iconOnly
            symbol={symbol}
            label={`${pair.baseAsset} / ${pair.quoteAsset}`}
          />
        )}
      </div>
      <div className="detail-quote grid min-w-0 justify-items-center gap-1 @4xl:justify-items-start">
        <MarketQuote
          live={!!session.live}
          open={tick?.open}
          close={tick?.close}
          age={covered ? age : "Switch to Burst for this pair’s price stream."}
        />
        <div className="flex flex-wrap items-center justify-center gap-1">
          {covered?.status === "TRADING" && <AlertShortcut symbol={symbol} />}
          <WatchlistWarning />
        </div>
      </div>
      {layout.controls}
      <div
        ref={panel}
        {...(!chartOnly && chartPanel)}
        className="@container min-w-0 space-y-1"
      >
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-center @md:justify-start @md:gap-y-2 @max-lg:[&_legend]:sr-only">
          <fieldset className="min-w-0">
            <legend className="mb-1 text-sm font-medium">Chart type</legend>
            <div className="chart-segments">
              <Button
                type="button"
                aria-pressed={!candles}
                onClick={() => setCandles(false)}
              >
                Line
              </Button>
              <Button
                type="button"
                aria-pressed={candles}
                onClick={showCandles}
              >
                Candles
              </Button>
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-1 text-sm font-medium">
              Candle interval
            </legend>
            <div className="chart-segments">
              {(["1m", "5m"] as const).map((value) => (
                <Button
                  key={value}
                  type="button"
                  aria-pressed={interval === value}
                  onClick={() => {
                    if (interval !== value && !candles) setShort(null);
                    setIntervalValue(value);
                  }}
                >
                  {value}
                </Button>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-1 text-sm font-medium">Candle window</legend>
            <div className="chart-segments">
              {[24, cap].map((size) => (
                <Button
                  key={size}
                  type="button"
                  aria-label={
                    size === 24
                      ? "Last 24 candles"
                      : `Full window · ${cap} candles`
                  }
                  aria-pressed={Boolean(short) === (size === 24)}
                  onClick={() => setShort(size === 24)}
                >
                  {size}
                </Button>
              ))}
            </div>
          </fieldset>
        </div>
        <QueryClientProvider client={client}>
          <Series
            key={interval}
            active={!chartPanel.hidden}
            {...props}
            short={short ?? false}
            candles={candles}
            interval={interval}
            chart={chart}
            toggle={toggle}
          />
        </QueryClientProvider>
      </div>
      {!chartOnly && (
        <div {...bookPanel} ref={layout.book} className="min-w-0 min-h-96">
          {!bookPanel.hidden && (
            <Suspense fallback={<p>Loading order book…</p>}>
              {session.live ? (
                watchDepth && (
                  <LivePanel
                    symbol={symbol}
                    compact={layout.compact}
                    watch={watchDepth}
                  />
                )
              ) : (
                <DemoPanel
                  {...props}
                  session={session}
                  compact={layout.compact}
                />
              )}
            </Suspense>
          )}
        </div>
      )}
    </section>
  );
}
