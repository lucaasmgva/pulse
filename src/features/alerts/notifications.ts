import type { Alert } from "./engine";

export function notifications(
  mode: Alert["mode"],
  api:
    | {
        new (title: string, options: NotificationOptions): object;
        permission: NotificationPermission;
        requestPermission: () => Promise<NotificationPermission>;
      }
    | undefined,
  active: () => boolean,
) {
  let enabled = false;
  return {
    async enable() {
      enabled = false;
      if (mode !== "live" || !api || !active()) return "unavailable";
      try {
        const permission =
          api.permission === "default"
            ? await api.requestPermission()
            : api.permission;
        enabled = permission === "granted" && active();
        return enabled ? "enabled" : "denied";
      } catch {
        return "unavailable";
      }
    },
    send(alert: Extract<Alert, { state: "triggered" }>) {
      if (
        !enabled ||
        mode !== "live" ||
        alert.mode !== "live" ||
        alert.trigger.source !== "binance" ||
        !active() ||
        api?.permission !== "granted"
      )
        return false;
      try {
        new api(`Pulse · ${alert.symbol}`, {
          body: `${alert.trigger.price} ${alert.quoteAsset} · ${alert.direction} ${alert.threshold}`,
        });
        return true;
      } catch {
        return false;
      }
    },
  };
}
