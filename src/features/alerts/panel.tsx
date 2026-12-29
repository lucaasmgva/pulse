import {
  useContext,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useStore } from "zustand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { positiveDecimal } from "../feed/contracts";
import type { startDemo } from "../feed/diagnostic-session";
import { filterPairs, searchTerm } from "../market/screen";
import { type Alert, alertLimit } from "./engine";
import type { AlertPreferences } from "./preferences";
import { AlertTarget } from "./shortcut";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "UTC",
});
const field =
  "min-h-12 min-w-0 w-full scroll-mt-4 scroll-mb-24 rounded-lg border border-muted-foreground bg-card px-3 text-base font-normal focus:border-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 aria-invalid:border-loss";
const states = {
  suspended: "Suspended · not monitoring prices",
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
  const { alerts, warning, conflict, announcement, sequence } = useStore(
    preferences.view,
  );
  const [edit, setEdit] = useState<string | null>(null);
  const eligible = useMemo(
    () =>
      catalog
        .filter((p) => p.status === "TRADING")
        .map((pair) => ({ pair, price: undefined, change: undefined })),
    [catalog],
  );
  const [symbol, setSymbol] = useState(eligible[0]?.pair.symbol ?? "");
  const [query, setQuery] = useState("");
  const [dirty, setDirty] = useState(false);
  const options = useMemo(
    () => filterPairs(eligible, query, "all"),
    [eligible, query],
  );
  const [direction, setDirection] = useState<Alert["direction"]>("above");
  const [threshold, setThreshold] = useState("");
  const [error, setError] = useState<"threshold" | "save" | "">("");
  const [permission, setPermission] = useState("off");
  // The draft survives demo restarts; the prepared crossing belongs to one session.
  const [simulation, setSimulation] = useState<{
    catalog: Session["catalog"];
    message: string;
    ready: boolean;
  } | null>(null);
  const scenario = simulation?.catalog === catalog ? simulation : null;
  const input = useRef<HTMLInputElement>(null);
  const prepareButton = useRef<HTMLButtonElement>(null);
  const pair = options.find(({ pair }) => pair.symbol === symbol)?.pair;
  const targetRef = useContext(AlertTarget);
  function canReplace() {
    return (
      (!edit && !dirty) || window.confirm("Discard your unsaved alert changes?")
    );
  }
  useImperativeHandle(targetRef, () => (next: string) => {
    if (!eligible.some(({ pair }) => pair.symbol === next)) return;
    if (!edit && next === symbol && pair) {
      input.current?.focus();
      return;
    }
    if (!canReplace()) {
      input.current?.focus();
      return;
    }
    setSymbol(next);
    setDirection("above");
    reset();
  });
  const target = alerts.find(
    (a) =>
      a.symbol === "DEMO1USDT" &&
      a.direction === "above" &&
      /^0*100(?:\.0+)?$/.test(a.threshold) &&
      (a.state === "armed" || a.state === "pending"),
  );
  function reset() {
    setDirty(false);
    setQuery("");
    setEdit(null);
    setThreshold("");
    setError("");
    input.current?.focus();
  }
  function simulate(prepare: boolean) {
    if (props.mode !== "demo") return;
    if (prepare && !canReplace()) return;
    try {
      const accepted = props.crossing(prepare);
      if (prepare && !edit) {
        setDirty(false);
        setQuery("");
        setSymbol("DEMO1USDT");
        setDirection("above");
        setThreshold("100");
        setError("");
      }
      setSimulation({
        catalog,
        ready: accepted === (prepare ? 1 : 3),
        message: `${prepare ? "Reference set to 99" : "99 → 101 → 99"} USDT · ${accepted}/${prepare ? 1 : 3} items accepted. DEMO1 stays at 99 until a profile or seed change.`,
      });
    } catch {
      setSimulation({
        catalog,
        ready: false,
        message: "Unable to run. Resume the feed and prepare again.",
      });
    }
  }
  return (
    <Card className="min-w-0 p-4 sm:p-6">
      <section
        aria-labelledby="alerts-title"
        className="@container min-w-0 space-y-3 wrap-anywhere"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="alerts-title"
            tabIndex={-1}
            className="text-xl font-bold tracking-tight"
          >
            Price alerts
          </h2>
          <span className="rounded-full bg-selection px-3 py-1 text-xs font-semibold text-primary">
            {mode === "demo" ? "Demo · On screen only" : "Live"} ·{" "}
            {alerts.length} / {alertLimit}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          Uses the miniTicker last price, not candles. Only observed crossings
          while this page runs count. Gaps may miss crossings. No guaranteed
          background monitoring.
        </p>
        <p
          role="status"
          aria-atomic="true"
          className="text-caution empty:sr-only"
        >
          {conflict
            ? "Alerts changed in another tab. Local rules remain active but changes are not saved. Reload to see saved alerts, then reapply your changes."
            : warning &&
              "Saved alerts could not be read or written. Changes are in memory only. Check browser storage before reloading. Review saved alerts before reapplying changes."}
        </p>
        {props.mode === "demo" ? (
          <div className="space-y-2 rounded-lg border border-border p-3">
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
                ref={prepareButton}
                onClick={() => simulate(true)}
              >
                Prepare 99
              </Button>
              <Button
                type="button"
                disabled={props.paused || !target || !scenario?.ready || !!edit}
                onClick={(event) => {
                  // Running the crossing disables this control. Keep focus in the group.
                  if (document.activeElement === event.currentTarget)
                    prepareButton.current?.focus();
                  simulate(false);
                }}
              >
                Run crossing
              </Button>
            </div>
            {scenario && <p className="text-sm">{scenario.message}</p>}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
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
          id="alert-settings"
          aria-label="Alert settings"
          onChange={() => {
            setDirty(true);
            if (error === "save") setError("");
          }}
          className="grid min-w-0 gap-3 rounded-xl bg-secondary-panel p-3 @2xl:grid-cols-3 [&_label]:font-medium"
          onSubmit={(event) => {
            event.preventDefault();
            if (!pair) return;
            const value = positiveDecimal.safeParse(threshold.trim());
            if (!value.success) {
              setError("threshold");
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
              setError("save");
            }
          }}
        >
          <div className="col-span-full grid min-w-0 gap-1">
            <label className="grid min-w-0 gap-1 text-sm">
              Filter markets
              <input
                className={field}
                maxLength={48}
                value={query}
                autoCapitalize="none"
                spellCheck={false}
                aria-controls="alert-symbol"
                aria-describedby="alert-options"
                onChange={(event) => {
                  const text = event.target.value;
                  const term = searchTerm(text);
                  setQuery(text);
                  setSymbol(
                    eligible.find(
                      ({ pair }) => pair.symbol.toUpperCase() === term,
                    )?.pair.symbol ?? "",
                  );
                  setError("");
                }}
              />
            </label>
            <p
              id="alert-options"
              role="status"
              className="text-sm text-muted-foreground"
            >
              {symbol && !pair
                ? `${symbol} is not available in this profile. Change profile or select another pair.`
                : options.length
                  ? `${options.length} available. Select a pair or enter its full symbol.`
                  : "No matching markets. Change the filter."}
            </p>
          </div>
          <label className="grid min-w-0 gap-1 text-sm">
            Alert pair
            <select
              id="alert-symbol"
              aria-describedby="alert-options"
              required
              className={field}
              value={pair?.symbol ?? ""}
              onChange={(e) => setSymbol(e.target.value)}
            >
              {!pair && (
                <option value="" disabled>
                  Choose a pair
                </option>
              )}
              {options.map(({ pair: p }) => (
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
            Threshold{pair ? ` (${pair.quoteAsset})` : ""}
            <input
              className={field}
              ref={input}
              inputMode="decimal"
              maxLength={48}
              required
              value={threshold}
              aria-invalid={error === "threshold"}
              aria-describedby={
                error === "threshold" ? "alert-error" : undefined
              }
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
              className="col-span-full rounded-lg border border-loss bg-loss-soft p-3 text-sm font-medium text-loss"
            >
              {error === "threshold"
                ? "Enter a positive decimal using a period, for example 100.25."
                : "Cannot save this alert. Check market coverage and the alert limit."}
            </p>
          )}
          {!edit && alerts.length >= alertLimit && (
            <p className="col-span-full text-sm text-caution">
              Alert limit reached. Remove an alert to create another.
            </p>
          )}
          <div className="col-span-full grid gap-2 @md:flex @md:flex-wrap">
            <Button
              type="submit"
              className="scroll-my-4 border-primary bg-primary text-primary-foreground"
              disabled={!pair || (!edit && alerts.length >= alertLimit)}
            >
              {edit ? "Save changes" : "Create alert"}
            </Button>
            {(edit || dirty || threshold) && (
              <Button
                type="button"
                onClick={() => {
                  setDirection("above");
                  setSymbol(eligible[0]?.pair.symbol ?? "");
                  reset();
                }}
              >
                {edit ? "Cancel edit" : "Cancel alert"}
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
          <div className="rounded-lg bg-background p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">No alerts yet.</p>
            <p>
              Choose a pair and set a threshold, or use Set alert in the
              screener.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {alerts.map((a) => {
              const available = catalog.some(
                (p) =>
                  p.symbol === a.symbol &&
                  p.quoteAsset === a.quoteAsset &&
                  p.status === "TRADING",
              );
              const suspended = a.state === "suspended";
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 tabular-nums"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold">
                      {a.symbol} {a.direction === "above" ? "≥" : "≤"}{" "}
                      {a.threshold} {a.quoteAsset}
                    </p>
                    <p className="mt-1 w-fit rounded-full bg-secondary-panel px-2 py-1 text-xs font-medium">
                      {states[a.state]}
                    </p>
                    {suspended ? (
                      <p className="text-caution">
                        {available
                          ? "Review this pair and threshold. Resume to start with the next fresh price."
                          : "Market unavailable. Reload when the original pair returns, then select Resume."}
                      </p>
                    ) : (
                      !available && (
                        <p className="text-caution">
                          Outside current coverage.
                          {mode === "demo" && " Switch to Burst."}
                        </p>
                      )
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
                  <fieldset className="flex min-w-0 flex-wrap gap-2">
                    <legend className="sr-only">
                      Actions for {a.symbol} at or {a.direction} {a.threshold}{" "}
                      {a.quoteAsset}
                    </legend>
                    <Button
                      type="button"
                      disabled={!available || suspended || !!edit}
                      onClick={() => {
                        if (!canReplace()) return;
                        setQuery("");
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
                    {(a.state === "triggered" || suspended) && (
                      <Button
                        type="button"
                        disabled={!available || edit === a.id}
                        onClick={() => {
                          rule("rearm", a.id);
                          input.current?.focus();
                        }}
                      >
                        {suspended ? "Resume" : "Rearm"}
                      </Button>
                    )}
                    <Button
                      type="button"
                      className="border-loss bg-loss-soft text-loss"
                      onClick={() => {
                        rule("remove", a.id);
                        if (edit === a.id) reset();
                        else input.current?.focus();
                      }}
                    >
                      Remove
                    </Button>
                  </fieldset>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Card>
  );
}
