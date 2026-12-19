import { readCatalog } from "./contracts";
import { type Dashboard, decodeSnapshot, demoData } from "./dashboard-data";
import type { Profile } from "./diagnostic-session";

const paths = {
  catalog: "exchangeInfo?symbolStatus=TRADING&showPermissionSets=false",
  prices: "ticker/24hr?symbolStatus=TRADING&type=MINI",
};
export class MarketError extends Error {
  constructor(readonly status: number) {
    super(`Market response ${status}`);
  }
}
export async function marketText(
  kind: keyof typeof paths,
  signal: AbortSignal,
  request: typeof fetch,
) {
  const response = await request(
    `https://data-api.binance.vision/api/v3/${paths[kind]}`,
    { signal, cache: "no-store", redirect: "error" },
  );
  if (!response.ok) throw new MarketError(response.status);
  if (Number(response.headers.get("age") ?? 0) !== 0)
    throw Error("Cached market data");
  const body = await response.text();
  if (body.length > 4000000) throw Error("Response too large");
  return body;
}

export async function readDashboard(
  profile: Profile,
  after: boolean,
  signal: AbortSignal,
  request?: typeof fetch,
  quote?: "USDT",
): Promise<Dashboard> {
  if (!request) return demoData(profile, after);
  const [pairs, text] = await Promise.all([
    marketText("catalog", signal, request),
    marketText("prices", signal, request),
  ]);
  const catalog = readCatalog(JSON.parse(pairs));
  if (!catalog) throw new Error("Invalid catalog");
  const markets = [...catalog.values()].filter(
    (p) =>
      p.status === "TRADING" &&
      (!quote ||
        (p.quoteAsset === quote &&
          p.symbol === p.baseAsset + quote &&
          !/^DEMO\d+USDT$/.test(p.symbol))),
  );
  const keys = new Set(markets.map((p) => p.symbol));
  const rows: unknown = JSON.parse(text);
  if (!Array.isArray(rows) || rows.length > 10000)
    throw Error("Invalid tickers");
  const result: Dashboard = {
    source: "binance",
    ageMs: null,
    generation: 1,
    catalog: markets,
    text: JSON.stringify(rows.filter((r) => keys.has(r?.symbol))),
  };
  const valid = decodeSnapshot(result);
  if (
    !valid.length ||
    new Set(valid.map((row) => row.market.symbol)).size !== valid.length
  )
    throw Error("Invalid snapshot");
  return result;
}
