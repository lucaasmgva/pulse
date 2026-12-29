import { z } from "../../lib/validation";
import {
  type Catalog,
  type FeedEvent,
  marketSymbol,
  type Origin,
  positiveDecimal,
} from "../feed/contracts";

const configSchema = z.object({
  id: z.string().trim().min(1).max(64),
  symbol: marketSymbol,
  mode: z.enum(["demo", "live"]),
  direction: z.enum(["above", "below"]),
  threshold: positiveDecimal,
});
type Config = z.infer<typeof configSchema> & { quoteAsset: string };
type Trigger = Origin & { id: string; price: string; eventMs: number };
export type Alert = Readonly<
  Config &
    (
      | { state: "pending" | "armed" | "beyond" | "suspended" }
      | { state: "triggered"; trigger: Trigger }
    )
>;
export type Book = Readonly<{
  origin: Origin;
  alerts: readonly Alert[];
  limit: number;
}>;
export type Observation = Origin & {
  event: FeedEvent;
  accepted: boolean;
  freshness: "fresh" | "unknown" | "stale";
  continuity: "continuous" | "gap" | "pair-gap";
};

export const alertLimit = 50;
export function createBook(origin: Origin, limit = alertLimit): Book {
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw new RangeError("Invalid alert limit");
  return { origin, alerts: [], limit };
}

// Both operands are validated unsigned decimal strings, never binary floats.
function matches(alert: Config, price: string) {
  const [a, af = ""] = price.split(".");
  const [b, bf = ""] = alert.threshold.split(".");
  const width = Math.max(a.length, b.length);
  const scale = Math.max(af.length, bf.length);
  const left = a.padStart(width, "0") + af.padEnd(scale, "0");
  const right = b.padStart(width, "0") + bf.padEnd(scale, "0");
  return alert.direction === "above" ? left >= right : left <= right;
}

const stored = configSchema.extend({
  quoteAsset: marketSymbol,
  suspended: z.literal(true).optional(),
  trigger: z
    .strictObject({
      id: configSchema.shape.id,
      source: z.enum(["demo", "binance"]),
      generation: z.int().nonnegative(),
      price: positiveDecimal,
      eventMs: z.int().min(0).max(8640000000000000),
    })
    .optional(),
});

// Never accept a persisted side, reference price or notification as current.
export function restoreAlerts(
  input: unknown,
  mode: Alert["mode"],
  catalog: Catalog,
  limit = alertLimit,
): Alert[] {
  const records = z.array(stored).max(limit).parse(input);
  const ids = new Set<string>();
  return records.map(({ trigger, suspended, ...config }): Alert => {
    const pair = catalog.get(config.symbol);
    if (
      ids.has(config.id) ||
      config.mode !== mode ||
      (pair && pair.quoteAsset !== config.quoteAsset)
    )
      throw Error("Invalid stored alert");
    ids.add(config.id);
    if (!trigger)
      return {
        ...config,
        state:
          suspended || pair?.status !== "TRADING" ? "suspended" : "pending",
      };
    if (
      suspended ||
      trigger.id !== config.id ||
      trigger.source !== (mode === "demo" ? "demo" : "binance") ||
      !matches(config, trigger.price)
    )
      throw Error("Invalid trigger");
    return { ...config, state: "triggered", trigger };
  });
}

// Also used on restore and source changes. A recorded trigger is terminal.
export function interrupt(book: Book, origin = book.origin): Book {
  return reset({ ...book, origin });
}

function reset(book: Book, symbol?: string): Book {
  return {
    ...book,
    alerts: book.alerts.map((alert) =>
      alert.state === "triggered" ||
      alert.state === "suspended" ||
      (symbol !== undefined && symbol !== alert.symbol)
        ? alert
        : { ...alert, state: "pending" },
    ),
  };
}

function current(origin: Origin, input: Observation) {
  return (
    input.source === origin.source && input.generation === origin.generation
  );
}

function eligible(config: Config, input: Observation) {
  const { event, source } = input;
  return (
    input.accepted &&
    input.freshness === "fresh" &&
    event.kind === "price" &&
    config.mode === (source === "demo" ? "demo" : "live") &&
    config.symbol === event.market.symbol &&
    config.quoteAsset === event.market.quoteAsset
  );
}

// The caller supplies the latest trusted logical reference, never the rendered price.
export function configure(
  book: Book,
  catalog: Catalog,
  action: "create" | "edit" | "rearm",
  input: unknown,
  reference?: Observation,
): Book {
  const previous =
    action === "rearm" ? book.alerts.find((a) => a.id === input) : undefined;
  const config = configSchema.parse(action === "rearm" ? previous : input);
  const market = catalog.get(config.symbol);
  if (market?.status !== "TRADING")
    throw new RangeError("Invalid alert market");
  if (previous && previous.quoteAsset !== market.quoteAsset)
    throw new RangeError("Quote currency changed");
  const index = book.alerts.findIndex((a) => a.id === config.id);
  if (action === "edit" && book.alerts[index]?.state === "suspended")
    throw new RangeError("Resume this alert before editing");
  if (
    action === "create"
      ? index !== -1 || book.alerts.length >= book.limit
      : index === -1
  )
    throw new RangeError("Invalid alert ID or limit");
  const next = { ...config, quoteAsset: market.quoteAsset };
  const alert: Alert = {
    ...next,
    state:
      previous?.state !== "suspended" &&
      reference &&
      current(book.origin, reference) &&
      eligible(next, reference) &&
      reference.continuity === "continuous"
        ? matches(next, reference.event.close)
          ? "beyond"
          : "armed"
        : "pending",
  };
  const alerts = book.alerts.slice();
  alerts[index < 0 ? alerts.length : index] = alert;
  return { ...book, alerts };
}

export function observe(
  book: Book,
  input: Observation,
): { book: Book; triggers: Trigger[] } {
  const triggers: Trigger[] = [];
  if (!current(book.origin, input)) return { book, triggers };
  const { event } = input;
  const base =
    input.continuity === "continuous"
      ? book
      : reset(
          book,
          input.continuity === "pair-gap" ? event.market.symbol : undefined,
        );
  if (event.kind !== "price" || !input.accepted || input.freshness !== "fresh")
    return { book: base, triggers };
  let changed: Alert[] | undefined;
  for (const [index, alert] of base.alerts.entries()) {
    if (
      alert.state === "triggered" ||
      alert.state === "suspended" ||
      !eligible(alert, input)
    )
      continue;
    const hit = matches(alert, event.close);
    if ((hit && alert.state === "beyond") || (!hit && alert.state === "armed"))
      continue;
    changed ??= base.alerts.slice();
    if (hit && alert.state === "armed") {
      const trigger = {
        ...base.origin,
        id: alert.id,
        price: event.close,
        eventMs: event.eventMs,
      };
      triggers.push(trigger);
      changed[index] = { ...alert, state: "triggered", trigger };
    } else changed[index] = { ...alert, state: hit ? "beyond" : "armed" };
  }
  return { book: changed ? { ...base, alerts: changed } : base, triggers };
}
