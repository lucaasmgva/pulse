import { cap, pairFor } from "../../../features/coin/candles";
import { historyRows } from "../../../features/coin/fixture";

const headers = { "Cache-Control": "no-store" };
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const keys = ["symbol", "interval", "limit", "seed", "cursor"];
  const bad = () =>
    Response.json(
      { error: "Invalid demo history request" },
      { status: 400, headers },
    );
  if (
    params.size !== keys.length ||
    keys.some((k) => params.getAll(k).length !== 1)
  )
    return bad();
  const symbol = params.get("symbol") ?? "";
  const interval = params.get("interval");
  function integer(key: string) {
    const text = params.get(key) ?? "";
    return /^(0|[1-9]\d{0,9})$/.test(text) ? Number(text) : Number.NaN;
  }
  const limit = integer("limit"),
    seed = integer("seed"),
    cursor = integer("cursor");
  if (
    !pairFor(symbol) ||
    (interval !== "1m" && interval !== "5m") ||
    !(limit >= 1 && limit <= cap && seed <= 0xffffffff && cursor <= 1000000)
  )
    return bad();
  return Response.json(
    {
      source: "demo",
      symbol,
      interval,
      seed,
      cursor,
      rows: historyRows(symbol, interval, seed, cursor, limit),
    },
    { headers },
  );
}
