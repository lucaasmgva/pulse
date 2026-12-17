import { createJSONStorage, persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import type { Catalog } from "../feed/contracts";
import { type Alert, type Book, restoreAlerts } from "./engine";

export function alertPreferences(mode: Alert["mode"], catalog: Catalog) {
  const empty: Book["alerts"] = [];
  const view = createStore(() => ({
    alerts: empty,
    warning: false,
    announcement: "",
    sequence: 0,
  }));
  const warn = () => view.setState({ warning: true });
  const saved = createStore(
    persist<{ records: unknown }>(() => ({ records: [] }), {
      name: `pulse:${mode}:alerts`,
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => ({
        getItem(key) {
          try {
            const text = localStorage.getItem(key);
            if (text && text.length > 64000) throw Error("Too large");
            return text;
          } catch {
            warn();
            return null;
          }
        },
        setItem(key, value) {
          try {
            localStorage.setItem(key, value);
          } catch {
            warn();
          }
        },
        removeItem(key) {
          try {
            localStorage.removeItem(key);
          } catch {
            warn();
          }
        },
      })),
      migrate() {
        throw Error("Unknown alert version");
      },
      merge(value, base) {
        if (value === undefined) return base;
        if (!value || typeof value !== "object" || !("records" in value))
          throw Error("Invalid alert storage");
        const alerts = restoreAlerts(value.records, mode, catalog);
        view.setState({ alerts });
        return { records: value.records };
      },
      onRehydrateStorage: () => (_, error) => {
        if (error) warn();
      },
    }),
  );
  function bind(
    onHit?: (alert: Extract<Alert, { state: "triggered" }>) => void,
  ) {
    const initial = restoreAlerts(saved.getState().records, mode, catalog);
    view.setState({ alerts: initial, announcement: "" });
    return {
      initial,
      changed(alerts: Book["alerts"], durable: boolean) {
        const previous = view.getState();
        const hits = alerts.filter(
          (a): a is Extract<Alert, { state: "triggered" }> =>
            a.state === "triggered" &&
            !previous.alerts.some(
              (old) => old.id === a.id && old.state === "triggered",
            ),
        );
        if (durable)
          saved.setState({
            records: alerts.map(({ state, ...record }) => record),
          });
        if (!hits.length) {
          view.setState(durable ? { alerts, announcement: "" } : { alerts });
          return;
        }
        const announcement = hits
          .map(
            (a) =>
              `${a.mode === "demo" ? "Demo" : "Live"} alert: ${a.symbol} crossed ${a.threshold} at ${a.trigger.price} ${a.quoteAsset}.`,
          )
          .join(" ");
        view.setState({
          alerts,
          announcement,
          sequence: previous.sequence + 1,
        });
        if (mode === "live") for (const hit of hits) onHit?.(hit);
      },
    };
  }
  return { view, bind, restore: () => saved.persist.rehydrate() };
}
export type AlertPreferences = ReturnType<typeof alertPreferences>;
