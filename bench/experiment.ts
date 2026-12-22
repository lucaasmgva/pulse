import { type Message, readCatalog } from "../src/features/feed/contracts";
import { featured } from "../src/features/feed/dashboard-data";
import { createReplay, profiles } from "../src/features/feed/demo";
import { createMarket } from "../src/features/feed/market";
import { append } from "../src/features/market/series";

export function cardHistory() {
  const history = new Map<string, readonly number[]>();
  return {
    history,
    sample(key: string, value: number) {
      if (featured.includes(key))
        history.set(key, append(history.get(key) ?? [], value));
    },
  };
}

export const plans = {
  ...profiles,
  proxy: { symbols: 300, periodMs: 1000, packets: 1, items: 100, spacingMs: 0 },
};
export type Scenario = keyof typeof plans;
export type Policy = "item" | "message" | "frame";
type Clock = {
  now: () => number;
  request: (fn: () => void) => number;
  cancel: (id: number) => void;
};
export const origin = { source: "demo", generation: 1 } as const;
export function fixture(scenario: Scenario, durationMs: number) {
  return createReplay(plans[scenario], { seed: 42, durationMs, generation: 1 });
}
export function experiment(
  scenario: Scenario,
  policy: Policy,
  clock: Clock,
  visibility: Pick<
    Document,
    "hidden" | "addEventListener" | "removeEventListener"
  >,
  trace = false,
  cards?: { sample: (key: string, close: number) => void },
) {
  const catalog = readCatalog(fixture(scenario, 1).catalog);
  if (!catalog) throw new Error("Missing catalog");
  const { now } = clock;
  const stats = {
    messages: 0,
    accepted: 0,
    rejected: 0,
    publications: 0,
    copied: 0,
    evaluations: 0,
    selectorMs: 0,
    costMs: 0,
    replaced: 0,
    noops: 0,
    peak: 0,
  };
  const samples: number[] = [];
  const distinct = new Set<string>();
  const retained = new Map<string, number>();
  const events: unknown[] = [],
    history: unknown[] = [],
    errors: unknown[] = [],
    hits: unknown[] = [];
  let frame: number | undefined;
  let selectionStart = 0;
  function timed(fn: () => void) {
    const start = now();
    fn();
    stats.costMs += now() - start;
  }
  const market = createMarket({
    catalog,
    origin,
    visibility,
    now,
    symbols: [...catalog.keys()],
    maxAgeMs: 3000,
    silenceMs: 3000,
    assess: () => ({ accepted: true, freshness: "fresh" }),
    onPrice: cards
      ? (event) => cards.sample(event.market.symbol, Number(event.close))
      : undefined,
    onCandle: (event) => {
      if (trace) history.push(event);
    },
    publication: {
      copied: (n) => {
        stats.copied += n;
      },
      rejected: (i, reason) => {
        stats.rejected++;
        if (trace) errors.push([stats.messages, i, reason]);
      },
      candidate: (key, at) => {
        distinct.add(key);
        if (retained.has(key)) stats.replaced++;
        retained.set(key, at);
        stats.peak = Math.max(stats.peak, retained.size);
      },
      boundary(kind, flush) {
        if (kind !== policy && !(policy === "frame" && kind === "message"))
          return;
        if (!retained.size || frame !== undefined) return;
        const publish = () => {
          const count = samples.length;
          flush();
          stats.noops += retained.size - (samples.length - count);
          retained.clear();
        };
        if (policy === "frame")
          frame = clock.request(() => {
            frame = undefined;
            timed(publish);
          });
        else publish();
      },
    },
  });
  const { view } = market;
  const selectors = new Map(
    [...catalog.keys()].map((k) => [k, view.select(k)]),
  );
  const off = [
    view.subscribe((state, prev) => {
      const at = now();
      stats.publications++;
      for (const [key, arrival] of retained) {
        const select = selectors.get(key);
        if (select && select(state) !== select(prev))
          samples.push(at - arrival);
      }
      selectionStart = now();
    }),
  ];
  if (!cards)
    for (const select of selectors.values())
      off.push(
        view.subscribe(
          (s) => select(s)?.close,
          () => {},
        ),
      );
  if (!cards)
    off.push(
      view.subscribe(() => {
        stats.selectorMs += now() - selectionStart;
        stats.evaluations += selectors.size;
      }),
    );
  market.rule("create", {
    mode: "demo",
    id: "cross",
    symbol: "DEMO1USDT",
    direction: "above",
    threshold: "100",
  });
  return {
    stats,
    samples,
    distinct,
    market,
    events,
    errors,
    history,
    hits,
    ingest(message: Message) {
      stats.messages++;
      timed(() => {
        const r = market.ingest(message);
        stats.accepted += r.accepted.length;
        if (r.error) {
          stats.rejected++;
          if (trace) errors.push([stats.messages, r.error]);
        }
        if (trace) events.push(r.accepted);
        hits.push(...r.triggers);
      });
    },
    dispose() {
      if (frame !== undefined) clock.cancel(frame);
      for (const unsubscribe of off) unsubscribe();
      market.dispose();
    },
  };
}
