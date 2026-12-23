import type { StateStorage } from "zustand/middleware";

// One adapter per persisted store. Reading and writing localStorage is not atomic.
export function preferenceStorage(
  unavailable: () => void,
  conflict: () => void,
  maxLength = Infinity,
): StateStorage<void> {
  let baseline: string | null | undefined;
  let stale = false;
  function write(key: string, value: string | null) {
    if (stale) return;
    try {
      if (baseline === undefined) return unavailable();
      if (localStorage.getItem(key) !== baseline) {
        stale = true;
        return conflict();
      }
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      baseline = value;
    } catch {
      unavailable();
    }
  }
  return {
    getItem(key) {
      try {
        const text = localStorage.getItem(key);
        if (text && text.length > maxLength) throw Error("Too large");
        baseline = text;
        return text;
      } catch {
        baseline = undefined;
        unavailable();
        return null;
      }
    },
    setItem: write,
    removeItem: (key) => write(key, null),
  };
}
