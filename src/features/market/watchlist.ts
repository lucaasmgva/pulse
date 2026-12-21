import { createJSONStorage, persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import { z } from "../../lib/validation";
import { pairFor } from "../coin/candles";
import { marketSymbol } from "../feed/contracts";
import type { Dashboard } from "../feed/dashboard-data";

export const pageSize = 6;
const editorial = [
  "BTCUSDT",
  "ETHUSDT",
  "BNBUSDT",
  "SOLUSDT",
  "XRPUSDT",
  "ADAUSDT",
];
export function highlights(eligible: ReadonlySet<string>) {
  const picks = editorial.filter((key) => eligible.has(key));
  if (picks.length < pageSize) {
    for (const key of [...eligible].sort()) {
      if (!picks.includes(key)) picks.push(key);
      if (picks.length === pageSize) break;
    }
  }
  return picks;
}

const saved = z.object({ symbols: z.array(z.unknown()) });
const demoSymbol = marketSymbol.refine((key) => pairFor(key) !== null);
export function createWatchlist(
  unavailable: () => void,
  source: Dashboard["source"] = "demo",
) {
  const schema = source === "demo" ? demoSymbol : marketSymbol;
  return createStore(
    persist<{ symbols: string[] }>(() => ({ symbols: [] }), {
      name: `pulse:${source}:watchlist`,
      version: 2,
      migrate(value, version) {
        const legacy = saved.parse(value);
        if (version !== 1 || legacy.symbols.length > pageSize)
          throw Error("Invalid watchlist version or size");
        return {
          symbols: legacy.symbols.filter(
            (key): key is string => typeof key === "string",
          ),
        };
      },
      skipHydration: true,
      storage: createJSONStorage(() => ({
        getItem(key) {
          try {
            return localStorage.getItem(key);
          } catch {
            unavailable();
            return null;
          }
        },
        setItem(key, value) {
          try {
            localStorage.setItem(key, value);
          } catch {
            unavailable();
          }
        },
        removeItem(key) {
          try {
            localStorage.removeItem(key);
          } catch {
            unavailable();
          }
        },
      })),
      merge(value, base) {
        const result = saved.safeParse(value);
        if (value !== undefined && !result.success) unavailable();
        if (!result.success) return base;
        const symbols = new Set<string>();
        for (const key of result.data.symbols) {
          const item = schema.safeParse(key);
          if (item.success) symbols.add(item.data);
          else unavailable();
        }
        return { symbols: [...symbols] };
      },
      onRehydrateStorage: () => (_, error) => {
        if (error) unavailable();
      },
    }),
  );
}
