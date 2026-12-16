import { type Message, normalize, readCatalog } from "./contracts";
import { createDemo } from "./demo";
import type { Profile } from "./diagnostic-session";

export const featured = [
  "DEMO14USDT",
  "DEMO18USDT",
  "DEMO22USDT",
  "DEMO6USDT",
  "DEMO30USDT",
  "DEMO26USDT",
];
export type Dashboard = {
  source: "demo" | "binance";
  ageMs: number | null;
  generation: number;
  catalog: {
    symbol: string;
    baseAsset: string;
    quoteAsset: string;
    status: string;
  }[];
  text: string;
};
export function decodeSnapshot(input: Dashboard) {
  const catalog = readCatalog({ symbols: input.catalog });
  if (!catalog) throw new Error("Invalid catalog");
  const message: Message = {
    source: input.source,
    generation: input.generation,
    receivedMs: 0,
    channel: { type: "snapshot" },
    text: input.text,
  };
  const batch = normalize(message, message, catalog);
  if (batch.error) throw new Error("Invalid snapshot");
  return batch.items.flatMap((item) =>
    "event" in item && item.event.kind === "snapshot" ? [item.event] : [],
  );
}

// Same wire contracts for server reads and deterministic local replay.
export function demoData(profile: Profile, after: boolean): Dashboard {
  const demo = createDemo({
    profile,
    seed: 42,
    generation: 1,
    durationMs: 60000,
  });
  const rows = decodeSnapshot({
    catalog: demo.catalog.symbols,
    source: "demo",
    ageMs: 0,
    generation: 1,
    text: demo.snapshot(0).text,
  });
  const text = JSON.stringify(
    rows.map((row) => {
      // DEMO26 has no tick until 1,000 ms under calm seed 42.
      const earlier = !after && row.market.symbol === featured[5];
      const lastPrice = earlier ? "120" : row.close;
      return {
        symbol: row.market.symbol,
        openPrice: row.open,
        lastPrice,
        highPrice: row.high,
        lowPrice: earlier ? lastPrice : row.low,
        volume: row.baseVolume,
        quoteVolume: earlier ? lastPrice : row.quoteVolume,
        openTime: row.openMs,
        closeTime: row.closeMs - (earlier ? 1 : 0),
      };
    }),
  );
  return {
    source: "demo",
    generation: 1,
    ageMs: 0,
    catalog: demo.catalog.symbols,
    text,
  };
}
