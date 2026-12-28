import { comparePrice } from "../feed/contracts";
import { type Candle, spans } from "./candles";

type Domain = [number, number];

// Suppress projection noise on the axis only. Preserve narrow ranges.
export function candleTick([low, high]: Domain) {
  const digits = Math.min(
    17,
    Math.max(7, 3 + Math.ceil(Math.log10(high / (high - low)))),
  );
  return (value: number) => String(Number(value.toPrecision(digits)));
}
type Scale = (value: number) => number | undefined;

// Input is the sorted, single-interval window returned by merge.
export function candleDomains(rows: readonly Candle[]) {
  const first = rows[0],
    last = rows.at(-1);
  if (!first || !last) return null;
  const step = spans[first.interval];
  const low = Math.min(...rows.map((r) => Number(r.low)));
  const high = Math.max(...rows.map((r) => Number(r.high)));
  const pad = Math.max((high - low) * 0.05, high * Number.EPSILON * 4);
  const margin = low === high ? high * 0.01 : pad;
  const x: Domain = [first.openMs - step / 2, last.openMs + step / 2];
  const y: Domain = [Math.max(0, low - margin), high + margin];
  return { x, y };
}

export function candleShape(row: Candle, x: Scale, y: Scale) {
  const center = x(row.openMs);
  const edge = x(row.openMs + spans[row.interval] / 2);
  const high = y(Number(row.high)),
    low = y(Number(row.low));
  const open = y(Number(row.open)),
    close = y(Number(row.close));
  if (
    center === undefined ||
    edge === undefined ||
    high === undefined ||
    low === undefined ||
    open === undefined ||
    close === undefined ||
    ![center, edge, high, low, open, close].every(Number.isFinite)
  )
    return null;
  const slot = 2 * Math.abs(edge - center);
  if (!slot) return null;
  const width = Math.min(22, slot * 0.72);
  const direction = comparePrice(row.close, row.open);
  return {
    center,
    width,
    high,
    low,
    top: Math.min(open, close),
    bottom: Math.max(open, close),
    direction,
  };
}
