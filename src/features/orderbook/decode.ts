import { z } from "../../lib/validation";
import { type Catalog, type Message, positiveDecimal } from "../feed/contracts";
import { limit, type Selection, summarize } from "./model";

const levels = z.array(z.tuple([positiveDecimal, positiveDecimal])).max(limit);
const envelope = z.object({
  stream: z.string().max(80),
  data: z.object({
    lastUpdateId: z.int().nonnegative(),
    bids: levels,
    asks: levels,
  }),
});

export function depthStream(symbol: string) {
  return `${symbol.toLowerCase()}@depth${limit}`;
}

export function decodeBook(
  message: Message,
  active: Selection,
  catalog: Catalog,
) {
  const { source, generation, receivedMs, text } = message;
  const market = catalog.get(active.symbol);
  if (
    message.channel.type !== "stream" ||
    source !== active.source ||
    generation !== active.generation ||
    !Number.isSafeInteger(generation) ||
    generation < 0 ||
    !Number.isFinite(receivedMs) ||
    receivedMs < 0 ||
    !market ||
    market.status !== "TRADING" ||
    market.symbol !== active.symbol ||
    text.length > 8192
  )
    return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = envelope.safeParse(raw);
  if (!parsed.success || parsed.data.stream !== depthStream(active.symbol))
    return null;
  const { stream, data } = parsed.data;
  const summary = summarize(data.bids, data.asks);
  if (!summary) return null;
  return {
    source,
    generation,
    market,
    stream,
    receivedMs,
    lastUpdateId: data.lastUpdateId,
    window: `Top ${limit}`,
    ...summary,
  };
}

export type OrderBook = NonNullable<ReturnType<typeof decodeBook>>;
