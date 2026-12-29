import { createStore } from "zustand/vanilla";
import { preferenceStorage } from "../../lib/preference-storage";
import { z } from "../../lib/validation";
import type { Catalog } from "../feed/contracts";
import { type Alert, type Book, restoreAlerts } from "./engine";

const envelope = z.strictObject({
  version: z.literal(1),
  state: z.strictObject({ records: z.array(z.looseObject({})) }),
});

function recordsFor(alerts: Book["alerts"]) {
  return alerts.map(({ state, ...record }) =>
    state === "suspended" ? { ...record, suspended: true } : record,
  );
}

export function alertPreferences(mode: Alert["mode"], catalog: Catalog) {
  const empty: Book["alerts"] = [];
  const view = createStore(() => ({
    alerts: empty,
    warning: false,
    conflict: false,
    announcement: "",
    sequence: 0,
  }));
  const key = `pulse:${mode}:alerts`;
  const maxLength = 64000;
  const warn = () => view.setState({ warning: true });
  const storage = preferenceStorage(
    warn,
    () => view.setState({ conflict: true }),
    maxLength,
  );
  let records = recordsFor(empty);
  let restored = false;

  function save() {
    const { warning, conflict } = view.getState();
    if (!restored || warning || conflict) return;
    const text = JSON.stringify({ state: { records }, version: 1 });
    if (text.length > maxLength) return warn();
    storage.setItem(key, text);
  }

  function reconcile(input: readonly object[], current: Catalog) {
    const alerts = restoreAlerts(input, mode, current);
    records = recordsFor(alerts);
    // Persist new suspensions once, even if the next action is a reload.
    if (
      alerts.some(
        (a, i) => a.state === "suspended" && !("suspended" in input[i]),
      )
    )
      save();
    return alerts;
  }

  // Read once per store: a rebind must not reset the conflict baseline.
  function restore() {
    if (restored) return;
    restored = true;
    const raw = storage.getItem(key);
    if (raw === null) return;
    if (typeof raw !== "string") return warn();
    try {
      const { state } = envelope.parse(JSON.parse(raw));
      view.setState({ alerts: reconcile(state.records, catalog) });
    } catch {
      warn();
    }
  }
  function bind(
    onHit?: (alert: Extract<Alert, { state: "triggered" }>) => void,
    current: Catalog = catalog,
  ) {
    let initial: Book["alerts"] = empty;
    try {
      initial = reconcile(records, current);
    } catch {
      warn();
    }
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
        if (durable) {
          records = recordsFor(alerts);
          save();
        }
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
  return { view, bind, restore };
}
export type AlertPreferences = ReturnType<typeof alertPreferences>;
