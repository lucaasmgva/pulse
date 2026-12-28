import { comparePrice, type Origin } from "../feed/contracts";

export const limit = 10;
export const cadenceMs = 1000;
export type Selection = Origin & { symbol: string };
export type Level = readonly [price: string, quantity: string];
type Row = Readonly<{ price: string; quantity: string; cumulative: string }>;

// The feed permits 48 characters, including the leading digit and decimal point.
const places = 46;
function units(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(places, "0"));
}

function decimal(value: bigint) {
  const digits = value.toString().padStart(places + 1, "0");
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return digits.slice(0, -places) + (fraction ? `.${fraction}` : "");
}

function side(levels: readonly Level[], order: 1 | -1) {
  const sorted = [...levels].sort(([a], [b]) => order * comparePrice(a, b));
  const rows: Row[] = [];
  let total = 0n;
  for (const [price, quantity] of sorted) {
    const previous = rows.at(-1);
    if (previous && comparePrice(previous.price, price) === 0) return null;
    total += units(quantity);
    rows.push({ price, quantity, cumulative: decimal(total) });
  }
  return rows;
}

// Both sides come from a single validated envelope; never merge with old rows.
export function summarize(bids: readonly Level[], asks: readonly Level[]) {
  const buy = side(bids, -1);
  const sell = side(asks, 1);
  if (!buy || !sell) return null;
  const bid = buy[0]?.price;
  const ask = sell[0]?.price;
  if (bid && ask && comparePrice(bid, ask) >= 0) return null;
  const bidTotal = buy.at(-1)?.cumulative ?? "0";
  const askTotal = sell.at(-1)?.cumulative ?? "0";
  const maximum = comparePrice(bidTotal, askTotal) > 0 ? bidTotal : askTotal;
  return {
    bids: buy,
    asks: sell,
    spread: bid && ask ? decimal(units(ask) - units(bid)) : null,
    // No denominator means no bars, not a fabricated unit of liquidity.
    scale: maximum === "0" ? null : maximum,
  };
}
