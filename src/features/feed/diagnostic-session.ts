import type { AlertPreferences } from "../alerts/preferences";
import { append } from "../market/series";
import { type Message, readCatalog } from "./contracts";
import { type Dashboard, featured } from "./dashboard-data";
import { createDemo, type profiles } from "./demo";
import { createMarket } from "./market";
import { reconciliation } from "./reconcile";

export type Profile = keyof typeof profiles;
export type Reading = {
  epoch?: number;
  paused?: boolean;
  cards?: ReadonlyMap<string, NonNullable<Reading["card"]>>;
  sync?: string;
  card?: {
    base: string;
    quote: string;
    symbol: string;
    samples: readonly number[];
    ageSeconds: number | null;
    state: "stale" | "quiet" | "fresh" | "unknown";
  };
  connection: string;
  freshness: string;
  last: number | null;
  age: number | null;
  reconnects: number;
  accepted: number;
  invalid: number;
};
export const initial: Reading = {
  connection: "Connecting",
  freshness: "Unknown",
  last: null,
  age: null,
  reconnects: 0,
  accepted: 0,
  invalid: 0,
};

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    }
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish, { once: true });
  });
}

export function startDemo(
  profile: Profile,
  seed: number,
  report: (reading: Reading) => void,
  preferences?: AlertPreferences,
) {
  const origin = { source: "demo", generation: 1 } as const;
  const demo = createDemo({ profile, seed, generation: 1, durationMs: 60000 });
  const catalog = readCatalog(demo.catalog);
  if (!catalog) throw new Error("Invalid demo catalog");
  const now = () => performance.now();
  const startedAt = now();
  // Allow scheduling delays between deliveries, not older price references.
  const maxAgeMs = profile === "calm" ? 300 : 3000;
  const silenceMs = 3000;
  let tracked = new Set(featured);
  const history = new Map<
    string,
    {
      samples: readonly number[];
      at: number;
      stale: boolean;
      uncertain?: boolean;
    }
  >();
  let cards = new Map<string, NonNullable<Reading["card"]>>();
  let syncStatus: string | { beforeRestart: string } = "Checking snapshot";
  let activation = 0;
  // A single arrival stamp per catalog key, never a series per table row.
  const stamps = new Map<
    string,
    { at: number; epoch: number; snapshot: boolean }
  >();
  const listeners = new Set<() => void>();
  let epoch = 0;
  let sampledAt = now();
  function interrupt(cause: "gap" | "restart" = "gap") {
    epoch++;
    activation++;
    market.interrupt();
    for (const pair of history.values()) pair.stale = true;
    sync.cancel();
    if (cause === "gap") {
      syncStatus = "Coverage interrupted";
    } else if (
      typeof syncStatus === "string" &&
      syncStatus !== "Coverage interrupted"
    ) {
      // Reset the series now, but keep the previous label until a price arrives.
      syncStatus = { beforeRestart: syncStatus };
    }
  }
  const market = createMarket({
    rules: preferences?.bind(),
    catalog,
    origin,
    symbols: [...catalog.keys()],
    visibility: document,
    now,
    maxAgeMs,
    silenceMs,
    assess: () => ({ accepted: true, freshness: "fresh" }),
    onPrice(event, at) {
      const key = event.market.symbol;
      stamps.set(key, { at, epoch, snapshot: false });
      if (!tracked.has(key)) return;
      const old = history.get(key);
      history.set(key, {
        samples: append(
          old && !old.stale ? old.samples : [],
          Number(event.close),
        ),
        at,
        stale: false,
      });
    },
  });
  const controller = new AbortController();
  const sync = reconciliation(market, now, (signal) =>
    fetch(`/api/snapshot?profile=${profile}`, {
      signal,
      cache: "no-store",
      redirect: "error",
    }),
  );
  const { signal } = controller;
  let disconnected = false,
    silent = false,
    awaiting = false;
  let last: number | null = null,
    arrival: number | null = null;
  let accepted = 0,
    invalid = 0,
    reconnects = 0;
  function sample() {
    sampledAt = now();
    for (const notify of listeners) notify();
    const age = arrival === null ? null : now() - arrival;
    const stale = age !== null && (disconnected || awaiting || age > silenceMs);
    if (stale && !awaiting) {
      interrupt();
      awaiting = true;
    }
    const next = new Map(cards);
    for (const [symbol, row] of history) {
      const selected = catalog?.get(symbol);
      if (!selected) continue;
      const pairAge = now() - row.at;
      const ageSeconds = row.uncertain ? null : Math.floor(pairAge / 1000);
      const state = row.stale
        ? "stale"
        : row.uncertain
          ? "unknown"
          : pairAge > 10000
            ? "quiet"
            : "fresh";
      const card = cards.get(symbol);
      if (
        card?.samples !== row.samples ||
        card.ageSeconds !== ageSeconds ||
        card.state !== state
      )
        next.set(
          symbol,
          Object.freeze({
            base: selected.baseAsset,
            quote: selected.quoteAsset,
            symbol,
            samples: row.samples,
            ageSeconds,
            state,
          }),
        );
    }
    cards = next;
    report({
      epoch,
      paused: document.hidden || disconnected || silent || awaiting,
      card: cards.get(featured[0]),
      cards,
      sync:
        typeof syncStatus === "string" ? syncStatus : syncStatus.beforeRestart,
      connection: disconnected ? "Disconnected" : "Connected",
      freshness:
        age === null ? "Unknown" : stale ? "No recent updates" : "Fresh",
      last,
      age,
      reconnects,
      accepted,
      invalid,
    });
  }
  function receive(message: Message) {
    if (disconnected || silent || signal.aborted) return;
    if (
      arrival !== null &&
      message.receivedMs - arrival > silenceMs &&
      !awaiting
    )
      interrupt();
    const result = market.ingest(message);
    if (result.error) invalid++;
    if (result.accepted.length) {
      if (!document.hidden) {
        if (typeof syncStatus !== "string") syncStatus = "Simulation restarted";
        else if (syncStatus === "Coverage interrupted")
          syncStatus = "Feed resumed · Earlier gap detected";
      }
      accepted += result.accepted.length;
      last = Date.now();
      arrival = message.receivedMs;
      awaiting = false;
    }
  }
  let holding = false;
  async function replay() {
    while (!signal.aborted) {
      const start = now();
      await demo.run({ now, wait }, receive, signal, () => holding);
      if (!signal.aborted)
        await wait(Math.max(0, 60000 - (now() - start)), signal);
      if (!signal.aborted) interrupt("restart");
    }
  }
  function activate() {
    const started = now();
    const id = ++activation;
    syncStatus = "Checking snapshot";
    void sync.activate(origin).then((keys) => {
      if (signal.aborted || id !== activation || disconnected) return;
      syncStatus = keys.length ? "Snapshot checked" : "Snapshot uncertain";
      for (const key of keys) {
        stamps.set(key, { at: started, epoch, snapshot: true });
        if (tracked.has(key) && !history.get(key)?.samples.length)
          history.set(key, {
            samples: [],
            at: started,
            stale: false,
            uncertain: true,
          });
      }
      sample();
    });
  }
  void replay();
  sample();
  const timer = setInterval(sample, 200);
  function visibility() {
    if (document.hidden) {
      interrupt();
      awaiting = true;
      sample();
    } else if (!disconnected) {
      activate();
      sample();
    }
  }
  document.addEventListener("visibilitychange", visibility);
  return {
    rule: market.rule,
    trackCards(keys: readonly string[]) {
      tracked = new Set(keys);
      for (const key of history.keys())
        if (!tracked.has(key)) history.delete(key);
      cards = new Map([...cards].filter(([key]) => tracked.has(key)));
      for (const key of tracked) {
        const stamp = stamps.get(key);
        if (stamp && !history.has(key))
          history.set(key, {
            samples: [],
            at: stamp.at,
            stale: stamp.epoch !== epoch,
            uncertain: stamp.snapshot,
          });
      }
    },
    crossing(prepare: boolean) {
      if (
        disconnected ||
        silent ||
        signal.aborted ||
        document.hidden ||
        (!prepare && !holding)
      )
        throw Error("Scenario unavailable");
      holding = true;
      const at = now();
      const before = accepted;
      receive(demo.crossing(at, at - startedAt, prepare));
      sample();
      return accepted - before;
    },
    seed,
    profile,
    elapsed: () => Math.floor(now() - startedAt),
    catalog: demo.catalog.symbols,
    subscribeAge(notify: () => void) {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    freshness(key: string) {
      const stamp = stamps.get(key);
      if (!stamp) return "Age unknown";
      if (stamp.snapshot)
        return stamp.epoch === epoch
          ? "Snapshot · Age unknown"
          : "Snapshot · Stale · Age unknown";
      const elapsed = Math.max(0, sampledAt - stamp.at);
      const state =
        stamp.epoch !== epoch
          ? "Stale"
          : elapsed > 10000
            ? "No recent updates"
            : "Fresh";
      const age =
        elapsed < 1000
          ? "Just received"
          : `Received ${Math.floor(elapsed / 1000)}s ago`;
      return `Feed · ${state} · ${age}`;
    },
    view: market.view,
    hydrate(snapshot: Dashboard) {
      const hydrated = market.beginSnapshot()(
        {
          source: snapshot.source,
          generation: snapshot.generation,
          receivedMs: now(),
          channel: { type: "snapshot" },
          text: snapshot.text,
        },
        snapshot.ageMs,
      );
      for (const key of hydrated) {
        stamps.set(key, {
          at: now() - (snapshot.ageMs ?? 0),
          epoch,
          snapshot: true,
        });
        if (tracked.has(key))
          history.set(key, {
            samples: [],
            at: now() - (snapshot.ageMs ?? 0),
            stale: false,
            uncertain: true,
          });
      }
      sample();
      activate();
    },
    disconnect() {
      disconnected = !disconnected;
      silent = false;
      awaiting = true;
      interrupt();
      if (!disconnected) {
        reconnects++;
        activate();
      }
      sample();
    },
    silence() {
      silent = !silent;
      sample();
    },
    malformed() {
      receive({
        ...origin,
        channel: { type: "stream" },
        receivedMs: now(),
        text: "{",
      });
      sample();
    },
    dispose() {
      document.removeEventListener("visibilitychange", visibility);
      controller.abort();
      sync.cancel();
      clearInterval(timer);
      listeners.clear();
      stamps.clear();
      market.dispose();
    },
  };
}
