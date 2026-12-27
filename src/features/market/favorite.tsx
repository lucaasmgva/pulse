import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { useStore } from "zustand";
import type { Dashboard } from "../feed/dashboard-data";
import { createWatchlist } from "./watchlist";

const Preferences = createContext<ReturnType<typeof createWatchlist> | null>(
  null,
);
type StorageIssue = "conflict" | "unavailable" | null;
const Warning = createContext<StorageIssue>(null);

export function WatchlistProvider({
  source,
  children,
}: {
  source: Dashboard["source"];
  children: ReactNode;
}) {
  const [warning, setWarning] = useState<StorageIssue>(null);
  const [store] = useState(() =>
    createWatchlist(
      () => setWarning("unavailable"),
      source,
      () => setWarning("conflict"),
    ),
  );
  useEffect(() => {
    void store.persist.rehydrate();
  }, [store]);
  return (
    <Preferences value={store}>
      <Warning value={warning}>{children}</Warning>
    </Preferences>
  );
}

export function WatchlistWarning() {
  const issue = useContext(Warning);
  return (
    <p role="status" aria-atomic="true" className="empty:sr-only">
      {issue &&
        (issue === "conflict"
          ? "Watchlist changed in another tab. Your changes are only in this tab. Reload to see saved pairs, then reapply your changes."
          : "Saved pairs could not be restored or saved. Your selection still works on this page.")}
    </p>
  );
}

export function useWatchlist() {
  const store = useContext(Preferences);
  if (!store) throw Error("Missing watchlist provider");
  return store;
}

export function Favorite({
  symbol,
  label,
  compact,
  iconOnly = compact,
  disabled,
  onRemove,
}: {
  symbol: string;
  label: string;
  compact?: boolean;
  iconOnly?: boolean;
  disabled?: boolean;
  onRemove?: () => void;
}) {
  const store = useWatchlist();
  const saved = useStore(store, (state) => state.symbols.includes(symbol));
  return (
    <button
      type="button"
      aria-pressed={saved}
      disabled={disabled}
      aria-label={`${compact ? "Favorite" : "Watchlist"} ${label}`}
      title={saved ? "Remove from watchlist" : "Add to watchlist"}
      onClick={() => {
        if (saved) onRemove?.();
        store.setState(({ symbols }) => ({
          symbols: symbols.includes(symbol)
            ? symbols.filter((key) => key !== symbol)
            : [...symbols, symbol],
        }));
      }}
      className="min-h-11 min-w-11 rounded-lg px-3 font-medium text-primary hover:bg-selection focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-selection"
    >
      <span aria-hidden="true" className="text-xl leading-none">
        {saved ? "★" : "☆"}
      </span>
      {!iconOnly && " Watchlist"}
    </button>
  );
}
