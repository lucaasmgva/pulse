import {
  type ColumnDef,
  getCoreRowModel,
  getSortedRowModel,
  type Row,
  useReactTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import Link from "next/link";
import {
  memo,
  type RefObject,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useStore } from "zustand";
import { Button } from "@/components/ui/button";
import { AlertShortcut } from "../alerts/shortcut";
import { Favorite } from "./favorite";
import {
  capture,
  change,
  type Entry,
  filterPairs,
  type Pair,
  parseScreen,
  type Screen,
  type Session,
  type Sort,
  screenUrl,
  searchTerm,
} from "./screen";

const price = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 12 });
const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  signDisplay: "exceptZero",
  minimumFractionDigits: 2,
});
const focus =
  "focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2";
const control = `${focus} min-h-12 min-w-0 rounded-lg border border-muted-foreground bg-card px-3 text-base font-normal focus:border-primary`;
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  hourCycle: "h23",
  timeStyle: "medium",
});
function ranking(session: Session) {
  return { data: capture(session), fixedAt: new Date() };
}
const columns: ColumnDef<Entry>[] = [
  { id: "pair", accessorFn: (r) => r.pair.symbol, sortingFn: "alphanumeric" },
  { accessorKey: "price", sortingFn: "basic", sortUndefined: "last" },
  { accessorKey: "change", sortingFn: "basic", sortUndefined: "last" },
];
const height = 48;
export const MarketRow = memo(function MarketRow({
  pair,
  index,
  session,
}: {
  pair: Pair;
  index: number;
  session: Session;
}) {
  const select = session.view.select(pair.symbol);
  const close = useStore(session.view, (s) => select(s)?.close);
  const open = useStore(session.view, (s) => select(s)?.open);
  const age = useSyncExternalStore(session.subscribeAge, () =>
    session.freshness(pair.symbol),
  );
  const delta = change(open, close);
  const element = useRef<HTMLTableRowElement>(null);
  useLayoutEffect(() => {
    const row = element.current;
    return () => {
      if (row?.contains(document.activeElement)) {
        row
          .closest("table")
          ?.tHead?.querySelector("button")
          ?.focus({ preventScroll: true });
      }
    };
  }, []);
  return (
    <tr
      ref={element}
      aria-rowindex={index + 2}
      style={{ height }}
      className="border-t border-border hover:bg-background focus-within:bg-selection"
    >
      <th scope="row" className="px-3 text-left">
        <Link
          tabIndex={0}
          prefetch={false}
          className={`inline-flex min-h-11 items-center font-bold underline-offset-4 hover:text-primary hover:underline focus-visible:text-primary ${focus}`}
          href={`/coin/${pair.symbol}`}
        >
          {pair.baseAsset} / {pair.quoteAsset}
        </Link>
      </th>
      <td className="text-center">
        {pair.status === "TRADING" && (
          <Favorite
            compact
            symbol={pair.symbol}
            label={`${pair.baseAsset} / ${pair.quoteAsset}`}
          />
        )}
      </td>
      <td className="text-center">
        {pair.status === "TRADING" && <AlertShortcut symbol={pair.symbol} />}
      </td>
      <td className="px-3 text-right font-semibold tabular-nums">
        {close
          ? `${price.format(Number(close))} ${pair.quoteAsset}`
          : "Unavailable"}
      </td>
      <td className="px-3 text-right">
        {delta === undefined ? (
          "Unavailable"
        ) : (
          <span
            className={`inline-block rounded-full px-2 py-1 font-semibold ${delta > 0 ? "bg-gain-soft text-gain" : delta < 0 ? "bg-loss-soft text-loss" : "bg-secondary-panel"}`}
          >
            {percent.format(delta)}
          </span>
        )}
      </td>
      <td className="px-3 text-left text-muted-foreground">
        {pair.status === "TRADING" ? age : pair.status}
      </td>
    </tr>
  );
});
export type BodyProps = {
  rows: Row<Entry>[];
  session: Session;
  viewport: RefObject<HTMLElement | null>;
};
function Spacer({ size }: { size: number }) {
  return size > 0 ? (
    <tbody aria-hidden="true">
      <tr>
        <td colSpan={6} style={{ height: size, padding: 0 }} />
      </tr>
    </tbody>
  ) : null;
}
function VirtualBody({ rows, session, viewport }: BodyProps) {
  "use no memo";
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => height,
    getItemKey: (i) => rows[i].id,
    overscan: 4,
  });
  const items = virtual.getVirtualItems();
  return (
    <>
      <Spacer size={items[0]?.start ?? 0} />
      <tbody>
        {items.map(({ index }) => {
          const row = rows[index];
          return (
            <MarketRow
              key={row.id}
              pair={row.original.pair}
              session={session}
              index={index}
            />
          );
        })}
      </tbody>
      <Spacer size={virtual.getTotalSize() - (items.at(-1)?.end ?? 0)} />
    </>
  );
}
const labels = { pair: "Pair", price: "Price", change: "24h change" };
const Results = memo(function Results({
  session,
  data,
  q,
  move,
  sort,
  desc,
  onSort,
}: { session: Session; data: Entry[]; onSort: (key: Sort) => void } & Screen) {
  "use no memo";
  const viewport = useRef<HTMLElement>(null);
  const filtered = useMemo(() => filterPairs(data, q, move), [data, q, move]);
  const column = sort ?? (searchTerm(q) ? null : "pair");
  const sorting = useMemo(
    () => (column ? [{ id: column, desc }] : []),
    [column, desc],
  );
  const table = useReactTable({
    data: filtered,
    columns,
    getRowId: (r) => r.pair.symbol,
    state: { sorting },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    autoResetPageIndex: false,
  });
  const rows = table.getRowModel().rows;
  useEffect(() => {
    if (rows.length) viewport.current?.scrollTo({ top: 0 });
  }, [rows]);
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="font-medium">
          {rows.length} of {data.length} markets
          {column
            ? ` · ${labels[column]} ${desc ? "descending" : "ascending"}`
            : " · Best matches first"}
        </p>
        <p className="font-medium text-primary @min-[66rem]:hidden">
          <span aria-hidden="true">↔ </span>Scroll for more columns
        </p>
      </div>
      <section
        className={`max-h-96 overflow-auto overscroll-x-contain scroll-pt-12 rounded-lg border border-border ${focus}`}
        ref={viewport}
        aria-label="Scrollable markets"
        tabIndex={-1}
      >
        <table
          aria-label={
            session.live ? "Binance spot markets" : "Demo spot markets"
          }
          aria-rowcount={rows.length + 1}
          className="w-full min-w-[66rem] table-fixed whitespace-nowrap text-sm tabular-nums"
        >
          <thead className="sticky top-0 z-10 bg-secondary-panel text-muted-foreground">
            <tr aria-rowindex={1}>
              {(["pair", "favorite", "alert", "price", "change"] as const).map(
                (key) =>
                  key === "alert" ? (
                    <th key={key} scope="col" className="w-24 text-center">
                      Alert
                    </th>
                  ) : key === "favorite" ? (
                    <th key={key} scope="col" className="w-20 text-center">
                      Favorite
                    </th>
                  ) : (
                    <th
                      key={key}
                      scope="col"
                      className={
                        key === "pair"
                          ? "w-48 text-left"
                          : key === "price"
                            ? "w-56 text-right"
                            : "w-40 text-right"
                      }
                      aria-sort={
                        key !== column
                          ? undefined
                          : desc
                            ? "descending"
                            : "ascending"
                      }
                    >
                      <button
                        type="button"
                        aria-describedby="scroll-help"
                        onKeyDown={(event) => {
                          const el = viewport.current;
                          if (!el) return;
                          const page = el.clientHeight - height;
                          const offsets = new Map([
                            ["Home", 0],
                            ["End", el.scrollHeight],
                            ["PageDown", el.scrollTop + page],
                            ["PageUp", el.scrollTop - page],
                            ["ArrowDown", el.scrollTop + height],
                            ["ArrowUp", el.scrollTop - height],
                          ]);
                          const top = offsets.get(event.key);
                          if (top !== undefined) {
                            event.preventDefault();
                            el.scrollTop = top;
                          }
                        }}
                        className={`${focus} min-h-12 px-3 font-semibold hover:underline ${column === key ? "text-primary underline underline-offset-4" : ""}`}
                        onClick={() => onSort(key)}
                      >
                        {labels[key]}{" "}
                        <span aria-hidden="true">
                          {column === key ? (desc ? "↓" : "↑") : "↕"}
                        </span>
                      </button>
                    </th>
                  ),
              )}
              <th scope="col" className="px-3 text-left">
                Source · Freshness · Age
              </th>
            </tr>
          </thead>
          <VirtualBody rows={rows} session={session} viewport={viewport} />
        </table>
      </section>
      {!rows.length && (
        <p
          role="status"
          className="rounded-lg bg-background p-4 text-sm text-muted-foreground"
        >
          No matching markets. Try another search or movement.
        </p>
      )}
    </>
  );
});
function current() {
  return parseScreen(new URLSearchParams(location.search));
}
export const Screener = memo(function Screener({
  session,
}: {
  session: Session;
}) {
  const [screen, setScreen] = useState(current);
  const [{ data, fixedAt }, setRanking] = useState(() => ranking(session));
  const q = useDeferredValue(screen.q);
  const search = useRef<HTMLInputElement>(null);
  const typing = useRef(false);
  useEffect(() => {
    function restore() {
      typing.current = false;
      const next = current();
      const url = screenUrl(location.href, next);
      if (url !== location.href) history.replaceState(null, "", url);
      setScreen(next);
      setRanking(ranking(session));
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [session]);
  function update(next: Screen, search = false) {
    const url = screenUrl(location.href, next);
    if (search && typing.current) history.replaceState(null, "", url);
    else if (url !== location.href) history.pushState(null, "", url);
    typing.current = search;
    setScreen(next);
    if (!search) setRanking(ranking(session));
  }
  return (
    <section
      aria-labelledby="screener"
      className="@container min-w-0 space-y-3 rounded-xl bg-card p-3 shadow-sm sm:p-5"
    >
      <h2
        id="screener"
        tabIndex={-1}
        className="text-xl font-bold tracking-tight"
      >
        Market screener · {session.live ? "Binance" : "Demo"}
      </h2>
      <div className="grid min-w-0 items-end gap-2 rounded-lg bg-secondary-panel p-3 @xs:grid-cols-2 @3xl:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
        <label className="col-span-full grid min-w-0 gap-1 text-sm font-medium @3xl:col-span-1">
          Search pairs
          <input
            ref={search}
            type="search"
            className={control}
            autoCapitalize="none"
            spellCheck={false}
            maxLength={48}
            placeholder={session.live ? "BTC / USDT" : "DEMO14 / USDT"}
            value={screen.q}
            onBlur={() => {
              typing.current = false;
            }}
            onChange={(e) => update({ ...screen, q: e.target.value }, true)}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          Movement
          <select
            className={control}
            value={screen.move}
            onChange={(e) => {
              const move = e.target.value;
              if (move === "all" || move === "up" || move === "down")
                update({ ...screen, move });
            }}
          >
            <option value="all">All markets</option>
            <option value="up">Gainers</option>
            <option value="down">Losers</option>
          </select>
        </label>
        <Button
          type="button"
          className="border-primary bg-primary px-2 text-sm text-primary-foreground"
          aria-describedby="ranking-time"
          onClick={() => setRanking(ranking(session))}
        >
          Refresh rankings
        </Button>
        {screen.sort && searchTerm(screen.q) && (
          <Button
            type="button"
            className="text-primary"
            onClick={() => {
              search.current?.focus();
              update({ ...screen, sort: null, desc: false });
            }}
          >
            Use relevance
          </Button>
        )}
      </div>
      <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
        <p id="ranking-time">
          <strong className="font-semibold text-foreground">
            Rankings fixed at{" "}
            <time dateTime={fixedAt.toISOString()}>
              {clock.format(fixedAt)} UTC
            </time>
          </strong>{" "}
          · Prices update independently. Refresh to update movement and ranking
          values.
        </p>
        <p id="scroll-help">
          On a column button, use ↑ / ↓, Page Up / Down, Home or End to scroll.
        </p>
      </div>
      <Results
        session={session}
        data={data}
        {...screen}
        q={q}
        onSort={(sort) =>
          update({
            ...screen,
            sort,
            desc:
              (screen.sort ?? (searchTerm(screen.q) ? null : "pair")) === sort
                ? !screen.desc
                : sort !== "pair",
          })
        }
      />
    </section>
  );
});
