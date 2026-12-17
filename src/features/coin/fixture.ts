import { decode, epoch, type Interval, spans } from "./candles";

// Synthetic observations every two seconds. Both intervals aggregate the same observations.
function sample(symbol: string, seed: number, offset: number) {
  const base = 99 + Number(symbol.slice(4, -4));
  if (offset === -2000 || offset === 0) return base;
  const index = offset / 2000;
  return (
    base +
    Math.round(
      300 * Math.sin(index / 47 + base + (seed % 997)) +
        100 * Math.cos(index / 11 + base) +
        50 * Math.sin(index + seed),
    ) /
      100
  );
}
function bar(
  symbol: string,
  interval: Interval,
  seed: number,
  start: number,
  end: number,
) {
  const values = [];
  for (let t = start; t <= end; t += 2000) values.push(sample(symbol, seed, t));
  return {
    s: symbol,
    t: epoch + start,
    T: epoch + start + spans[interval] - 1,
    i: interval,
    o: String(values[0]),
    h: String(Math.max(...values)),
    l: String(Math.min(...values)),
    c: String(values.at(-1)),
    v: String(values.length),
    q: values.reduce((a, b) => a + b, 0).toFixed(2),
  };
}
export function historyRows(
  symbol: string,
  interval: Interval,
  seed: number,
  cursor: number,
  limit: number,
) {
  const span = spans[interval];
  return Array.from({ length: limit }, (_, i) => {
    const start = (cursor + i - limit) * span;
    const k = bar(symbol, interval, seed, start, start + span - 2000);
    return [k.t, k.o, k.h, k.l, k.c, k.v, k.T, k.q, Number(k.v), "0", "0", "0"];
  });
}
export function observation(
  symbol: string,
  interval: Interval,
  seed: number,
  elapsed: number,
  closed = false,
) {
  const span = spans[interval];
  const boundary = Math.floor(elapsed / span) * span;
  const end = closed ? boundary - 2000 : Math.floor(elapsed / 2000) * 2000;
  const k = bar(
    symbol,
    interval,
    seed,
    closed ? boundary - span : boundary,
    end,
  );
  const text = JSON.stringify({
    stream: `${symbol.toLowerCase()}@kline_${interval}`,
    data: {
      s: symbol,
      e: "kline",
      E: closed ? k.T : epoch + end,
      k: { ...k, x: closed },
    },
  });
  return decode(symbol, interval, text, true)[0];
}
