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
const control = `${focus} rounded-lg border border-muted-foreground bg-card px-3 min-h-11`;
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
      className="border-t border-border hover:bg-background"
    >
      <th scope="row" className="px-3 text-left">
        <Link
          tabIndex={0}
          prefetch={false}
          className={`inline-flex min-h-11 items-center text-primary underline ${focus}`}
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
      <td className="px-3 text-right">
        {close
          ? `${price.format(Number(close))} ${pair.quoteAsset}`
          : "Unavailable"}
      </td>
      <td
        className={`px-3 text-right ${delta ? (delta > 0 ? "text-gain" : "text-loss") : ""}`}
      >
        {delta === undefined ? "Unavailable" : percent.format(delta)}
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
      <p className="text-sm">
        {rows.length} of {data.length} markets
        {!column && " · Best matches first"}
      </p>
      <section
        className={`max-h-96 overflow-auto rounded-lg border border-border ${focus}`}
        ref={viewport}
        aria-label="Scrollable markets"
        tabIndex={-1}
      >
        <table
          aria-label={
            session.live ? "Binance spot markets" : "Demo spot markets"
          }
          aria-rowcount={rows.length + 1}
          className="w-full min-w-[62rem] table-fixed whitespace-nowrap text-sm"
        >
          <thead className="sticky top-0 z-10 bg-background">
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
                        key === "pair" ? "w-1/5 text-left" : "w-1/6 text-right"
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
                        className={`${focus} min-h-12 px-3`}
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
        {!rows.length && (
          <p className="p-4">
            No matching markets. Try another search or movement.
          </p>
        )}
      </section>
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
  const [data, setData] = useState(() => capture(session));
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
      setData(capture(session));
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
    if (!search) setData(capture(session));
  }
  return (
    <section
      aria-labelledby="screener"
      className="min-w-0 space-y-4 rounded-xl bg-card p-4 sm:p-6"
    >
      <h2
        id="screener"
        tabIndex={-1}
        className="text-2xl font-semibold tracking-tight"
      >
        Market screener · {session.live ? "Binance" : "Demo"}
      </h2>
      <p id="scroll-help" className="text-sm text-muted-foreground">
        Prices update continuously. Movement and order stay fixed until you
        change them or refresh rankings. Scroll for more columns. On a column
        button, use ↑ / ↓, Page Up / Down, Home or End to scroll.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-0 flex-auto gap-1 text-sm">
          Search pairs
          <input
            ref={search}
            type="search"
            className={`${control} min-w-0`}
            maxLength={48}
            placeholder={session.live ? "BTC / USDT" : "DEMO14 / USDT"}
            value={screen.q}
            onBlur={() => {
              typing.current = false;
            }}
            onChange={(e) => update({ ...screen, q: e.target.value }, true)}
          />
        </label>
        <label className="grid gap-1 text-sm">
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
        <button
          type="button"
          className={`${control} text-primary`}
          onClick={() => setData(capture(session))}
        >
          Refresh rankings
        </button>
        {screen.sort && searchTerm(screen.q) && (
          <button
            type="button"
            className={`${control} text-primary`}
            onClick={() => {
              search.current?.focus();
              update({ ...screen, sort: null, desc: false });
            }}
          >
            Use relevance
          </button>
        )}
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
