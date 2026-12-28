import type { OrderBook } from "./decode";
import type { Selection } from "./model";

export type Phase =
  "Loading" | "Current" | "Delayed" | "Disconnected" | "Unavailable";

export function visibleBook(active: Selection, phase: Phase, book?: OrderBook) {
  if (
    !book ||
    phase === "Loading" ||
    phase === "Unavailable" ||
    active.symbol !== book.market.symbol ||
    active.source !== book.source ||
    active.generation !== book.generation
  )
    return null;
  return book;
}

// Only the decorative width is approximate. Quantities remain decimal strings.
export function depthWidth(total: string, scale: string | null) {
  if (!scale || Number(scale) <= 0) return 0;
  return Math.min(100, (100 * Number(total)) / Number(scale));
}

export function bookLayout(book: OrderBook, width: number, compact: boolean) {
  const rows = [...book.bids, ...book.asks];
  const longest = Math.max(
    book.market.baseAsset.length,
    book.market.quoteAsset.length,
    ...rows.flatMap((row) => [
      row.price.length,
      row.quantity.length,
      row.cumulative.length,
    ]),
  );
  // Reserve space for tabular figures and cell padding on both sides.
  if (compact && width >= Math.max(400, 4 * (longest * 9 + 16)))
    return "mirror";
  return width >= Math.max(300, 3 * (longest * 9 + 16)) ? "columns" : "stack";
}
