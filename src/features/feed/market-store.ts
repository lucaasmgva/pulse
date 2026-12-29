import { subscribeWithSelector } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import type { FeedEvent } from "./contracts";

type Price = Extract<FeedEvent, { kind: "price" | "snapshot" }>;
type Row = Readonly<Omit<Price, "market" | "eventMs"> & { quoteAsset: string }>;
type Page = ReadonlyArray<Row | undefined>;
const width = 64;

export type CopyProbe = (references: number) => void;
export function marketStore(symbols: Iterable<string>, copied?: CopyProbe) {
  const slots = new Map<string, number>();
  for (const symbol of symbols) slots.set(symbol, slots.size);
  const initial: ReadonlyArray<Page> = Object.freeze([]);
  const store = createStore(subscribeWithSelector(() => initial));
  function select(symbol: string) {
    const index = slots.get(symbol);
    return (pages: ReadonlyArray<Page>) =>
      index === undefined
        ? undefined
        : pages[Math.floor(index / width)]?.[index % width];
  }

  // One root replacement, copying only pages with a net change.
  function publish(delta: ReadonlyMap<string, Price | undefined>) {
    const before = store.getState();
    const changed = new Map<number, (Row | undefined)[]>();
    for (const [symbol, price] of delta) {
      const index = slots.get(symbol);
      if (index === undefined) continue;
      const page = Math.floor(index / width);
      const slot = index % width;
      const old = before[page]?.[slot];
      let row: Row | undefined;
      if (price) {
        const {
          kind,
          open,
          close,
          high,
          low,
          baseVolume,
          quoteVolume,
          market: { quoteAsset },
        } = price;
        if (
          old &&
          old.kind === kind &&
          old.close === close &&
          old.open === open &&
          old.high === high &&
          old.low === low &&
          old.baseVolume === baseVolume &&
          old.quoteVolume === quoteVolume &&
          old.quoteAsset === quoteAsset
        )
          continue;
        row = Object.freeze({
          kind,
          open,
          close,
          high,
          low,
          baseVolume,
          quoteVolume,
          quoteAsset,
        });
      } else if (!old) continue;
      let copy = changed.get(page);
      if (!copy) {
        copy = before[page]?.slice() ?? [];
        copied?.(copy.length);
        changed.set(page, copy);
      }
      copy[slot] = row;
    }
    if (!changed.size) return;
    const next = before.slice();
    copied?.(next.length);
    for (const [page, copy] of changed) next[page] = Object.freeze(copy);
    store.setState(Object.freeze(next), true);
  }
  const { getState, getInitialState, subscribe } = store;
  return {
    view: { getState, getInitialState, subscribe, select },
    publish,
    clear() {
      if (getState().length) store.setState(getInitialState(), true);
    },
  };
}
