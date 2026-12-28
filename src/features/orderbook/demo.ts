import { type Catalog, positiveDecimal } from "../feed/contracts";
import { decodeBook, depthStream } from "./decode";
import { cadenceMs, type Level, limit } from "./model";

type Step = {
  symbol: string;
  reference: string;
  generation: number;
  seed: number;
  elapsedMs: number;
  receivedMs: number;
  paused: boolean;
  connected: boolean;
};

// Recompute a step directly, without advancing the ticker's replay or a timer.
export function demoBook(step: Step, catalog: Catalog) {
  const { symbol, reference, generation, seed, elapsedMs, receivedMs } = step;
  if (
    step.paused ||
    !step.connected ||
    !/^DEMO[1-9]\d*USDT$/.test(symbol) ||
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    !Number.isSafeInteger(elapsedMs) ||
    elapsedMs < 0 ||
    !positiveDecimal.safeParse(reference).success
  )
    return null;

  const second = Math.floor(elapsedMs / cadenceMs);
  let state = seed;
  for (const char of `${symbol}:${second}`) {
    state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
  }
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  }

  // Demo quotes are in USDT. Work in cents, retaining finer input precision.
  const [whole, fraction = ""] = reference.split(".");
  const places = Math.max(2, fraction.length);
  const center = BigInt(whole + fraction.padEnd(places, "0"));
  if (center <= BigInt(limit)) return null;
  function levels(direction: bigint): Level[] {
    return Array.from({ length: limit }, (_, i) => {
      const digits = (center + direction * BigInt(i + 1))
        .toString()
        .padStart(places + 1, "0");
      const price = `${digits.slice(0, -places)}.${digits.slice(-places)}`;
      const quantity = `0.${String(1 + (random() % 9999)).padStart(4, "0")}`;
      return [price, quantity];
    });
  }
  const active = { source: "demo", symbol, generation } as const;
  return decodeBook(
    {
      ...active,
      receivedMs,
      channel: { type: "stream" },
      text: JSON.stringify({
        stream: depthStream(symbol),
        data: {
          lastUpdateId: second,
          bids: levels(-1n),
          asks: levels(1n),
        },
      }),
    },
    active,
    catalog,
  );
}
