import type { startDemo } from "../feed/diagnostic-session";
export type Session = Pick<
  ReturnType<typeof startDemo>,
  "catalog" | "view" | "freshness" | "subscribeAge" | "elapsed" | "trackCards"
> & { live?: boolean; signal?: AbortSignal };
export type Pair = Session["catalog"][number];
export type Sort = "pair" | "price" | "change";
export type Screen = {
  q: string;
  move: "all" | "up" | "down";
  sort: Sort | null;
  desc: boolean;
};
export function parseScreen(params: URLSearchParams): Screen {
  function single(k: string) {
    const values = params.getAll(k);
    return values.length === 1 ? values[0] : "";
  }
  const move = single("move");
  const sort = single("sort");
  const desc = single("dir") === "desc";
  return {
    q: single("q").slice(0, 48),
    move: move === "up" || move === "down" ? move : "all",
    // Earlier links encoded descending pair order with dir alone.
    sort:
      sort === "price" || sort === "change" || sort === "pair"
        ? sort
        : desc
          ? "pair"
          : null,
    desc,
  };
}
export function screenUrl(href: string, s: Screen) {
  const url = new URL(href);
  for (const [key, value] of Object.entries({
    q: s.q,
    move: s.move === "all" ? "" : s.move,
    sort: s.sort ?? "",
    dir: s.desc ? "desc" : "",
  })) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  return url.href;
}
export function change(open: string | undefined, close: string | undefined) {
  if (!open || !close || Number(open) <= 0) return undefined;
  const ratio = (Number(close) - Number(open)) / Number(open);
  return Number.isFinite(ratio) ? ratio : undefined;
}
export function capture(session: Session) {
  const state = session.view.getState();
  return session.catalog.map((pair) => {
    const row = session.view.select(pair.symbol)(state);
    return {
      pair,
      price: row ? Number(row.close) : undefined,
      change: change(row?.open, row?.close),
    };
  });
}
export type Entry = ReturnType<typeof capture>[number];
export function searchTerm(q: string) {
  return q.toUpperCase().replace(/[\s/_.-]/gu, "");
}
export function filterPairs(rows: Entry[], q: string, move: Screen["move"]) {
  const term = searchTerm(q);
  const matches: Entry[] = [];
  const ranked: { row: Entry; rank: number }[] = [];
  for (const row of rows) {
    const delta = row.change ?? 0;
    if ((move === "up" && delta <= 0) || (move === "down" && delta >= 0))
      continue;
    if (!term) {
      matches.push(row);
      continue;
    }
    const symbol = row.pair.symbol.toUpperCase();
    const index = symbol.indexOf(term);
    if (index < 0) continue;
    const rank =
      symbol === term
        ? 0
        : row.pair.baseAsset.toUpperCase() === term
          ? 1
          : index === 0
            ? 2
            : 3;
    ranked.push({ row, rank });
  }
  if (!term) return matches;
  ranked.sort(
    (a, b) =>
      a.rank - b.rank ||
      (a.row.pair.symbol < b.row.pair.symbol
        ? -1
        : a.row.pair.symbol > b.row.pair.symbol
          ? 1
          : 0),
  );
  return ranked.map(({ row }) => row);
}
