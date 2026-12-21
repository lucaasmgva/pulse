import { useRef, useState } from "react";
import { useStore } from "zustand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { positiveDecimal } from "../feed/contracts";
import type { startDemo } from "../feed/diagnostic-session";
import { type Alert, alertLimit } from "./engine";
import type { AlertPreferences } from "./preferences";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "UTC",
});
const field =
  "min-h-12 min-w-0 rounded-lg border border-muted-foreground bg-background px-3 focus-visible:outline-2 focus-visible:outline-ring";
const states = {
  pending: "Pending · waiting for a fresh price",
  armed: "Armed · watching for a crossing",
  beyond: "Beyond · waiting for a return",
  triggered: "Triggered · rearm to watch again",
};
type Session = Pick<
  ReturnType<typeof startDemo>,
  "catalog" | "rule" | "crossing"
>;
type Shared = {
  preferences: AlertPreferences;
  catalog: Session["catalog"];
  rule: Session["rule"];
};
type Props = Shared &
  (
    | { mode: "demo"; crossing: Session["crossing"]; paused: boolean }
    | { mode: "live"; enable: () => Promise<string> }
  );

export function AlertPanel(props: Props) {
  const { catalog, preferences, rule, mode } = props;
  const { alerts, warning, announcement, sequence } = useStore(
    preferences.view,
  );
  const [edit, setEdit] = useState<string | null>(null);
  const [symbol, setSymbol] = useState(catalog[0].symbol);
  const [direction, setDirection] = useState<Alert["direction"]>("above");
  const [threshold, setThreshold] = useState("");
  const [error, setError] = useState("");
  const [permission, setPermission] = useState("off");
  const [scenario, setScenario] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const pair = catalog.find((p) => p.symbol === symbol);
  const target = alerts.find(
    (a) =>
      a.symbol === "DEMO1USDT" &&
      a.direction === "above" &&
      /^0*100(?:\.0+)?$/.test(a.threshold) &&
      (a.state === "armed" || a.state === "pending"),
  );
  function reset() {
    setEdit(null);
    setThreshold("");
    setError("");
    input.current?.focus();
  }
  function simulate(prepare: boolean) {
    if (props.mode !== "demo") return;
    try {
      const accepted = props.crossing(prepare);
      if (prepare && !edit) {
        setSymbol("DEMO1USDT");
        setDirection("above");
        setThreshold("100");
        setError("");
      }
      setScenario(
        `${prepare ? "Reference set to 99" : "99 → 101 → 99"} USDT · ${accepted}/${prepare ? 1 : 3} items accepted. DEMO1 stays at 99 until a profile or seed change.`,
      );
    } catch {
      setScenario("Unable to run. Resume the feed and prepare again.");
    }
  }
  return (
    <Card>
      <section
        aria-labelledby="alerts-title"
        className="min-w-0 space-y-4 [overflow-wrap:anywhere]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="alerts-title"
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight"
          >
            Price alerts
          </h2>
          <span className="text-sm font-semibold text-primary">
            {mode === "demo" ? "Demo · On screen only" : "Live"} ·{" "}
            {alerts.length} / {alertLimit}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          Uses the miniTicker last price, not candles. Only observed crossings
          while this page runs count. Gaps may miss crossings. No guaranteed
          background monitoring.
        </p>
        {warning && (
          <p className="text-caution">
            Saved alerts could not be read or written. Changes may last only for
            this session.
          </p>
        )}
        {props.mode === "demo" ? (
          <div className="space-y-3 rounded-lg border border-border p-4">
            <h3 className="font-semibold">Cross and return · DEMO1 / USDT</h3>
            <p className="text-sm">
              Prepare 99 USDT, then create an alert at or above 100. The first
              99 arms a pending alert. Next, run 99 → 101 → 99 in one message.
              This changes the simulated market for all DEMO1 alerts.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={props.paused || !!edit}
                onClick={() => simulate(true)}
              >
                Prepare 99
              </Button>
              <Button
                type="button"
                disabled={props.paused || !target || !scenario || !!edit}
                onClick={() => simulate(false)}
              >
                Run crossing
              </Button>
            </div>
            {scenario && <p className="text-sm">{scenario}</p>}
          </div>
        ) : (
          <div>
            <Button
              type="button"
              onClick={async () => setPermission(await props.enable())}
            >
              Enable system notifications
            </Button>
            <p>System notifications: {permission}</p>
          </div>
        )}
        <form
          aria-label="Alert settings"
          className="grid min-w-0 gap-3 md:grid-cols-3"
          onSubmit={(event) => {
            event.preventDefault();
            const value = positiveDecimal.safeParse(threshold.trim());
            if (!value.success) {
              setError(
                "Enter a positive decimal using a period, for example 100.25.",
              );
              input.current?.focus();
              return;
            }
            try {
              rule(edit ? "edit" : "create", {
                id: edit ?? crypto.randomUUID(),
                mode,
                symbol,
                direction,
                threshold: value.data,
              });
              reset();
            } catch {
              setError(
                "Cannot save this alert. Check market coverage and the alert limit.",
              );
            }
          }}
        >
          <label className="grid min-w-0 gap-1 text-sm">
            Alert pair
            <select
              className={field}
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
            >
              {catalog.map((p) => (
                <option key={p.symbol} value={p.symbol}>
                  {p.baseAsset} / {p.quoteAsset}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 gap-1 text-sm">
            Condition
            <select
              className={field}
              value={direction}
              onChange={(e) =>
                setDirection(e.target.value === "above" ? "above" : "below")
              }
            >
              <option value="above">At or above (≥)</option>
              <option value="below">At or below (≤)</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-1 text-sm">
            Threshold ({pair?.quoteAsset})
            <input
              className={field}
              ref={input}
              inputMode="decimal"
              maxLength={48}
              required
              value={threshold}
              aria-invalid={!!error}
              aria-describedby={error ? "alert-error" : undefined}
              onChange={(e) => {
                setThreshold(e.target.value);
                setError("");
              }}
            />
          </label>
          {error && (
            <p
              id="alert-error"
              role="alert"
              className="text-loss md:col-span-3"
            >
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3 md:col-span-3">
            <Button
              type="submit"
              disabled={!edit && alerts.length >= alertLimit}
            >
              {edit ? "Save changes" : "Create alert"}
            </Button>
            {edit && (
              <Button type="button" onClick={reset}>
                Cancel edit
              </Button>
            )}
          </div>
        </form>
        <div
          aria-live="polite"
          aria-atomic="true"
          className="font-semibold text-primary"
        >
          {announcement && <p key={sequence}>{announcement}</p>}
        </div>
        {!alerts.length ? (
          <p className="text-sm text-muted-foreground">No alerts yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {alerts.map((a) => {
              const available = catalog.some((p) => p.symbol === a.symbol);
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold">
                      {a.symbol} {a.direction === "above" ? "≥" : "≤"}{" "}
                      {a.threshold} {a.quoteAsset}
                    </p>
                    <p className="text-sm">{states[a.state]}</p>
                    {!available && (
                      <p className="text-caution">
                        Outside current coverage. Switch to Burst.
                      </p>
                    )}
                    {a.state === "triggered" && (
                      <p className="text-sm text-primary">
                        {a.trigger.source === "demo"
                          ? "Simulated feed"
                          : "Binance"}{" "}
                        · {a.trigger.price} {a.quoteAsset} ·{" "}
                        {when.format(a.trigger.eventMs)} UTC
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={!available}
                      onClick={() => {
                        setEdit(a.id);
                        setSymbol(a.symbol);
                        setThreshold(a.threshold);
                        setDirection(a.direction);
                        setError("");
                        input.current?.focus();
                      }}
                    >
                      Edit
                    </Button>
                    {a.state === "triggered" && (
                      <Button
                        type="button"
                        disabled={!available || edit === a.id}
                        onClick={() => {
                          rule("rearm", a.id);
                          input.current?.focus();
                        }}
                      >
                        Rearm
                      </Button>
                    )}
                    <Button
                      type="button"
                      onClick={() => {
                        rule("remove", a.id);
                        if (edit === a.id) reset();
                        else input.current?.focus();
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Card>
  );
}
