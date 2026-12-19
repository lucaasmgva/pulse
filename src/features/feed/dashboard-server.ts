import { readCatalog } from "./contracts";
import { type Dashboard, decodeSnapshot, demoData } from "./dashboard-data";
import type { Profile } from "./diagnostic-session";

// No public network by default. A server-side HTTP reader can be injected in tests.
export async function readDashboard(
  profile: Profile,
  after: boolean,
  signal: AbortSignal,
  request?: typeof fetch,
): Promise<Dashboard> {
  const fixture = request ? null : demoData(profile, after);
  const get = async (path: "exchangeInfo" | "ticker/24hr") => {
    const response = request
      ? await request(`https://data-api.binance.vision/api/v3/${path}`, {
          signal,
          cache: "no-store",
          redirect: "error",
        })
      : Response.json(
          path === "exchangeInfo"
            ? { symbols: fixture?.catalog }
            : JSON.parse(fixture?.text ?? "[]"),
        );
    if (!response.ok) throw new Error(`Market response ${response.status}`);
    const body = await response.text();
    if (body.length > 4000000) throw new Error("Response too large");
    return body;
  };
  const [pairs, text] = await Promise.all([
    get("exchangeInfo"),
    get("ticker/24hr"),
  ]);
  const raw = JSON.parse(pairs);
  // In live mode, limit to USDT-quoted TRADING pairs to keep the payload manageable.
  // Test callers may pass a custom request with non-USDT fixtures; only filter real Binance responses.
  if (
    request &&
    raw.symbols &&
    raw.symbols.length > 500 &&
    raw.symbols.some((s: { quoteAsset?: string }) => s.quoteAsset === "USDT")
  ) {
    raw.symbols = raw.symbols.filter(
      (s: { quoteAsset?: string; status?: string }) =>
        s.quoteAsset === "USDT" && s.status === "TRADING",
    );
  }
  const catalog = readCatalog(raw);
  if (!catalog) throw new Error("Invalid catalog");
  const result: Dashboard = {
    source: fixture ? "demo" : "binance",
    ageMs: fixture ? 0 : null,
    generation: 1,
    catalog: [...catalog.values()],
    text,
  };
  decodeSnapshot(result);
  return result;
}
