import type { startDemo } from "../feed/diagnostic-session";
export type Session = Pick<
  ReturnType<typeof startDemo>,
  "catalog" | "view" | "freshness" | "subscribeAge" | "elapsed" | "trackCards"
> & { live?: boolean };
export type Pair = Session["catalog"][number];
export type Sort = "pair" | "price" | "change";
export type Screen = {
  q: string;
  move: "all" | "up" | "down";
  sort: Sort;
  desc: boolean;
};
export function parseScreen(params: URLSearchParams): Screen {
  function single(k: string) {
    const values = params.getAll(k);
    return values.length === 1 ? values[0] : "";
  }
  const move = single("move");
  const sort = single("sort");
  return {
    q: single("q").slice(0, 48),
    move: move === "up" || move === "down" ? move : "all",
    sort: sort === "price" || sort === "change" ? sort : "pair",
    desc: single("dir") === "desc",
  };
}
export function screenUrl(href: string, s: Screen) {
  const url = new URL(href);
  for (const [key, value] of Object.entries({
    q: s.q,
    move: s.move === "all" ? "" : s.move,
    sort: s.sort === "pair" ? "" : s.sort,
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
export function filterPairs(rows: Entry[], q: string, move: Screen["move"]) {
  const term = q.toUpperCase().replace(/[\s/]/g, "");
  return rows.filter(
    (row) =>
      row.pair.symbol.includes(term) &&
      (move === "all" ||
        (move === "up" ? (row.change ?? 0) > 0 : (row.change ?? 0) < 0)),
  );
}
