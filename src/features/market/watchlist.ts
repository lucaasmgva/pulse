import { createJSONStorage, persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import { z } from "../../lib/validation";
import { featured } from "../feed/dashboard-data";

const saved = z.object({
  symbols: z.array(z.string().max(32)).max(featured.length),
});
export function createWatchlist(
  unavailable: () => void,
  keys = featured,
  source = "demo",
) {
  return createStore(
    persist<{ symbols: string[] }>(() => ({ symbols: [] }), {
      name: `pulse:${source}:watchlist`,
      version: 1,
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
        return result.success
          ? {
              symbols: [
                ...new Set(result.data.symbols.filter((s) => keys.includes(s))),
              ],
            }
          : base;
      },
      onRehydrateStorage: () => (_, error) => {
        if (error) unavailable();
      },
    }),
  );
}
