import { z } from "../../lib/validation";

const symbol = z.string().regex(/^[\p{L}\p{N}]{1,32}$/u);

export { symbol as marketSymbol };

const market = z.object({
  symbol,
  baseAsset: symbol,
  quoteAsset: symbol,
  status: z.string().min(1).max(32),
});
type Market = z.infer<typeof market>;
export type Catalog = ReadonlyMap<string, Market>;

export function readCatalog(input: unknown): Catalog | null {
  const parsed = z
    .object({ symbols: z.array(market).min(1).max(10000) })
    .safeParse(input);
  if (!parsed.success) return null;
  const catalog = new Map<string, Market>();
  for (const pair of parsed.data.symbols) {
    if (catalog.has(pair.symbol)) return null;
    catalog.set(pair.symbol, pair);
  }
  return catalog;
}

// Keep the wire decimal (including trailing zeros), not a rounded JS price.
const decimal = z
  .string()
  .max(48)
  .regex(/^\d+(?:\.\d+)?$/)
  .refine((v) => Number.isFinite(Number(v)));
const positive = decimal.refine((v) => Number(v) > 0);

export { positive as positiveDecimal };

const time = z.int().nonnegative().max(8640000000000000);
const fields = {
  s: symbol,
  c: positive,
  o: positive,
  h: positive,
  l: positive,
  v: decimal,
  q: decimal,
};
const ticker = z.object({ ...fields, e: z.literal("24hrMiniTicker"), E: time });
const kline = z.object({
  e: z.literal("kline"),
  E: time,
  s: symbol,
  k: z.object({
    ...fields,
    i: z.enum(["1m", "5m"]),
    t: time,
    T: time,
    x: z.boolean(),
  }),
});
const snapshot = z.object({
  symbol,
  lastPrice: positive,
  openPrice: positive,
  highPrice: positive,
  lowPrice: positive,
  volume: decimal,
  quoteVolume: decimal,
  openTime: time,
  closeTime: time,
});
const history = z.tuple([
  time,
  positive,
  positive,
  positive,
  positive,
  decimal,
  time,
  decimal,
  z.int().nonnegative(),
  decimal,
  decimal,
  z.string(),
]);
const envelope = z.object({ stream: z.string().max(80), data: z.unknown() });

type Quote = {
  market: Market;
  open: string;
  high: string;
  low: string;
  close: string;
  baseVolume: string;
  quoteVolume: string;
};
export type FeedEvent = Quote &
  (
    | { kind: "price"; eventMs: number }
    | { kind: "snapshot"; openMs: number; closeMs: number }
    | {
        kind: "candle";
        interval: "1m" | "5m";
        openMs: number;
        closeMs: number;
        closed: boolean | null;
        eventMs: number | null;
      }
  );
type Channel =
  | { type: "stream" }
  | { type: "snapshot" }
  | { type: "history"; symbol: string; interval: "1m" | "5m" };
export type Origin = { source: "demo" | "binance"; generation: number };
export type Message = Origin & {
  channel: Channel;
  receivedMs: number;
  text: string;
};
type Rejection = "invalid" | "unknown-symbol" | "inactive" | "stream-mismatch";
type Item =
  { index: number; event: FeedEvent } | { index: number; error: Rejection };
type Batch = Omit<Message, "text"> & {
  items: Item[];
  error?: "obsolete" | "invalid-message" | "limit";
};

function quote(
  catalog: Catalog,
  row: Pick<z.infer<typeof ticker>, keyof typeof fields>,
): Quote | Rejection {
  const market = catalog.get(row.s);
  if (!market) return "unknown-symbol";
  if (market.status !== "TRADING") return "inactive";
  return {
    market,
    open: row.o,
    high: row.h,
    low: row.l,
    close: row.c,
    baseVolume: row.v,
    quoteVolume: row.q,
  };
}

// Compare validated decimal strings before projecting prices onto a pixel scale.
export function comparePrice(left: string, right: string) {
  const [a, af = ""] = left.split(".");
  const [b, bf = ""] = right.split(".");
  const width = Math.max(a.length, b.length);
  const scale = Math.max(af.length, bf.length);
  const x = a.padStart(width, "0") + af.padEnd(scale, "0");
  const y = b.padStart(width, "0") + bf.padEnd(scale, "0");
  return x === y ? 0 : x < y ? -1 : 1;
}

function candleQuote(catalog: Catalog, row: Parameters<typeof quote>[1]) {
  for (const price of [row.o, row.c]) {
    if (comparePrice(price, row.l) < 0 || comparePrice(price, row.h) > 0)
      return "invalid";
  }
  return quote(catalog, row);
}

function classify(
  input: unknown,
  channel: Channel,
  stream: string | null,
  catalog: Catalog,
): FeedEvent | Rejection {
  if (channel.type === "snapshot") {
    const result = snapshot.safeParse(input);
    if (!result.success) return "invalid";
    const d = result.data;
    if (d.openTime > d.closeTime) return "invalid";
    const q = quote(catalog, {
      s: d.symbol,
      o: d.openPrice,
      h: d.highPrice,
      l: d.lowPrice,
      c: d.lastPrice,
      v: d.volume,
      q: d.quoteVolume,
    });
    return typeof q === "string"
      ? q
      : { ...q, kind: "snapshot", openMs: d.openTime, closeMs: d.closeTime };
  }
  if (channel.type === "history") {
    const result = history.safeParse(input);
    if (
      !result.success ||
      (channel.interval !== "1m" && channel.interval !== "5m")
    )
      return "invalid";
    const span = channel.interval === "1m" ? 60000 : 300000;
    const [openMs, o, h, l, c, v, closeMs, q] = result.data;
    if (openMs % span !== 0 || closeMs !== openMs + span - 1) return "invalid";
    const values = candleQuote(catalog, {
      s: channel.symbol,
      o,
      h,
      l,
      c,
      v,
      q,
    });
    return typeof values === "string"
      ? values
      : {
          ...values,
          kind: "candle",
          interval: channel.interval,
          openMs,
          closeMs,
          closed: null,
          eventMs: null,
        };
  }
  if (stream?.endsWith("@kline_1m") || stream?.endsWith("@kline_5m")) {
    const result = kline.safeParse(input);
    if (!result.success) return "invalid";
    const { k, s, E } = result.data;
    if (s !== k.s || stream !== `${s.toLowerCase()}@kline_${k.i}`)
      return "stream-mismatch";
    const span = k.i === "1m" ? 60000 : 300000;
    if (k.t % span !== 0 || k.T !== k.t + span - 1) return "invalid";
    const values = candleQuote(catalog, k);
    return typeof values === "string"
      ? values
      : {
          ...values,
          kind: "candle",
          interval: k.i,
          openMs: k.t,
          closeMs: k.T,
          closed: k.x,
          eventMs: E,
        };
  }
  const result = ticker.safeParse(input);
  if (!result.success) return "invalid";
  const d = result.data;
  if (
    stream !== "!miniTicker@arr" &&
    stream !== `${d.s.toLowerCase()}@miniTicker`
  )
    return "stream-mismatch";
  const values = quote(catalog, d);
  return typeof values === "string"
    ? values
    : { ...values, kind: "price", eventMs: d.E };
}

export function normalize(
  message: Message,
  active: Origin,
  catalog: Catalog,
): Batch {
  const { text, ...meta } = message;
  const batch: Batch = { ...meta, items: [] };
  if (meta.source !== active.source || meta.generation !== active.generation)
    return { ...batch, error: "obsolete" };
  if (text.length > 4000000) return { ...batch, error: "limit" };
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { ...batch, error: "invalid-message" };
  }
  let stream: string | null = null;
  if (meta.channel.type === "stream") {
    const parsed = envelope.safeParse(body);
    if (!parsed.success) return { ...batch, error: "invalid-message" };
    stream = parsed.data.stream;
    body = parsed.data.data;
    const arrayStream = stream === "!miniTicker@arr";
    if (
      arrayStream !== Array.isArray(body) ||
      (!arrayStream &&
        !/^[\p{L}\p{N}]{1,32}@(miniTicker|kline_[15]m)$/u.test(stream))
    )
      return { ...batch, error: "invalid-message" };
  }
  if (meta.channel.type === "history" && !Array.isArray(body))
    return { ...batch, error: "invalid-message" };
  const rows: unknown[] = Array.isArray(body) ? body : [body];
  if (rows.length > (meta.channel.type === "history" ? 1000 : 10000))
    return { ...batch, error: "limit" };
  for (const [index, row] of rows.entries()) {
    const event = classify(row, meta.channel, stream, catalog);
    batch.items.push(
      typeof event === "string" ? { index, error: event } : { index, event },
    );
  }
  return batch;
}
