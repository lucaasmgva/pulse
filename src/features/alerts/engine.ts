import { z } from "zod";
import {
  type Catalog,
  type FeedEvent,
  type Origin,
  positiveDecimal,
} from "../feed/contracts";

const configSchema = z.object({
  id: z.string().trim().min(1).max(64),
  symbol: z.string().min(1).max(32),
  mode: z.enum(["demo", "live"]),
  direction: z.enum(["above", "below"]),
  threshold: positiveDecimal,
});
type Config = z.infer<typeof configSchema> & { quoteAsset: string };
type Trigger = Origin & { id: string; price: string; eventMs: number };
type Alert = Readonly<
  Config &
    (
      | { state: "pending" | "armed" | "beyond" }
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

export function createBook(origin: Origin, limit = 50): Book {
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

// Also used on restore and source changes. A recorded trigger is terminal.
export function interrupt(book: Book, origin = book.origin): Book {
  return reset({ ...book, origin });
}

function reset(book: Book, symbol?: string): Book {
  return {
    ...book,
    alerts: book.alerts.map((alert) =>
      alert.state === "triggered" ||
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
    if (alert.state === "triggered" || !eligible(alert, input)) continue;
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
