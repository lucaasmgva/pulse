import type { Message } from "./contracts";

export const profiles = {
  calm: { symbols: 30, periodMs: 200, packets: 1, items: 1, spacingMs: 0 },
  burst: {
    symbols: 300,
    periodMs: 2000,
    packets: 10,
    items: 100,
    spacingMs: 5,
  },
} as const;

type Options = {
  profile: keyof typeof profiles;
  seed: number;
  durationMs: number;
  generation: number;
};
type Clock = {
  now: () => number;
  wait: (ms: number, signal: AbortSignal) => Promise<void>;
};
const epoch = Date.UTC(2026, 0, 1);

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state;
  };
}

export function createDemo({ profile, seed, durationMs, generation }: Options) {
  return createReplay(profiles[profile], { seed, durationMs, generation });
}

export function createReplay(
  plan: Record<keyof typeof profiles.calm, number>,
  { seed, durationMs, generation }: Omit<Options, "profile">,
) {
  if (
    !Object.values(plan).every(Number.isSafeInteger) ||
    plan.symbols < 1 ||
    plan.symbols > 2000 ||
    plan.items < 1 ||
    plan.items > plan.symbols ||
    plan.periodMs < 1 ||
    plan.packets < 1 ||
    plan.packets > 100 ||
    plan.spacingMs < 0 ||
    (plan.packets - 1) * plan.spacingMs >= plan.periodMs
  )
    throw new RangeError("Invalid replay plan");
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    !Number.isInteger(durationMs) ||
    durationMs < 1 ||
    durationMs > 60000
  )
    throw new RangeError("Invalid demo seed or duration");
  const symbols = Array.from({ length: plan.symbols }, (_, index) => {
    const baseAsset = `DEMO${index + 1}`;
    return {
      symbol: `${baseAsset}USDT`,
      baseAsset,
      quoteAsset: "USDT",
      status: "TRADING",
    };
  });
  const initial = symbols.map(({ symbol }, index) => {
    const price = String(100 + index);
    return {
      symbol,
      openPrice: price,
      highPrice: price,
      lowPrice: price,
      lastPrice: price,
      volume: "1",
      quoteVolume: price,
      openTime: epoch - 86400000,
      closeTime: epoch - 1,
    };
  });
  const origin = { source: "demo", generation } as const;
  function history(symbol: string, receivedMs: number): Message {
    const row = initial.find((pair) => pair.symbol === symbol);
    if (!row) throw new RangeError("Unknown demo symbol");
    const p = row.lastPrice;
    return {
      ...origin,
      receivedMs,
      channel: { type: "history", symbol, interval: "1m" },
      text: JSON.stringify([
        [epoch - 60000, p, p, p, p, "1", epoch - 1, p, 1, "1", p, "0"],
      ]),
    };
  }
  async function run(
    clock: Clock,
    emit: (message: Message) => void,
    signal: AbortSignal,
    holding: () => boolean = () => false,
  ) {
    const random = seeded(seed);
    const rows = initial.map((row) => ({ ...row }));
    const start = clock.now();
    let delivered = 0;
    for (let cycle = 0; cycle < durationMs; cycle += plan.periodMs) {
      for (let n = 0; n < plan.packets; n++) {
        const offset = cycle + n * plan.spacingMs;
        if (offset >= durationMs || signal.aborted) return delivered;
        const delay = start + offset - clock.now();
        if (delay > 0) await clock.wait(delay, signal);
        if (signal.aborted) return delivered;
        const first = random() % rows.length;
        const data = Array.from({ length: plan.items }, (_, i) => {
          const row = rows[(first + i) % rows.length];
          const generated = Number(row.openPrice) + (random() % 11) - 5;
          const price =
            row.symbol === "DEMO1USDT" && holding() ? 99 : generated;
          row.highPrice = String(Math.max(Number(row.highPrice), price));
          row.lowPrice = String(Math.min(Number(row.lowPrice), price));
          row.volume = String(Number(row.volume) + 1);
          row.quoteVolume = String(Number(row.quoteVolume) + price);
          return {
            e: "24hrMiniTicker",
            E: epoch + offset,
            s: row.symbol,
            c: String(price),
            o: row.openPrice,
            h: row.highPrice,
            l: row.lowPrice,
            v: row.volume,
            q: row.quoteVolume,
          };
        });
        const text = JSON.stringify({ stream: "!miniTicker@arr", data });
        emit({
          ...origin,
          channel: { type: "stream" },
          text,
          receivedMs: clock.now(),
        });
        delivered += data.length;
      }
    }
    return delivered;
  }
  return {
    catalog: { symbols },
    crossing(receivedMs: number, offset: number, prepare: boolean): Message {
      const data = (prepare ? ["99"] : ["99", "101", "99"]).map((c, i) => ({
        e: "24hrMiniTicker",
        s: "DEMO1USDT",
        E: epoch + Math.floor(offset) + i,
        o: "100",
        c,
        h: "101",
        l: "99",
        v: "1",
        q: c,
      }));
      return {
        ...origin,
        receivedMs,
        channel: { type: "stream" },
        text: JSON.stringify({ stream: "!miniTicker@arr", data }),
      };
    },
    history,
    run,
    snapshot: (receivedMs: number): Message => ({
      ...origin,
      channel: { type: "snapshot" },
      receivedMs,
      text: JSON.stringify(initial),
    }),
  };
}
