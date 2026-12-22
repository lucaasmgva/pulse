import { expect, it } from "vitest";
import {
  cardHistory,
  experiment,
  fixture,
  origin,
  type Policy,
  type Scenario,
} from "./experiment";

class Visible extends EventTarget {
  hidden = false;
}
async function replay(policy: Policy, scenario: Scenario, cards = false) {
  const series = cards ? cardHistory() : undefined;
  let t = 0,
    queued: (() => void) | undefined;
  const now = () => t;
  function drain() {
    const run = queued;
    queued = undefined;
    run?.();
  }
  const e = experiment(
    scenario,
    policy,
    {
      now,
      request: (fn) => {
        expect(queued).toBeUndefined();
        queued = fn;
        return 1;
      },
      cancel: () => {
        queued = undefined;
      },
    },
    new Visible(),
    true,
    series,
  );
  const s = "DEMO1USDT";
  const tick = {
    s,
    e: "24hrMiniTicker",
    E: 120001,
    c: "99",
    h: "101",
    l: "99",
    o: "99",
    v: "1",
    q: "99",
  };
  function send(data: unknown, stream = "!miniTicker@arr") {
    e.ingest({
      ...origin,
      receivedMs: t,
      channel: { type: "stream" },
      text: JSON.stringify({ stream, data }),
    });
  }
  send([tick]);
  drain();
  send([tick, { ...tick, c: "101" }, tick, null, { ...tick, s: "UNKNOWN" }]);
  send([{ ...tick, c: "101" }]);
  send([tick]);
  send(
    {
      s,
      e: "kline",
      E: 120002,
      k: { ...tick, t: 120000, T: 179999, x: true, i: "1m", c: "101" },
    },
    "demo1usdt@kline_1m",
  );
  expect(e.market.alerts()[0].state).toBe("triggered");
  expect(e.hits).toEqual([
    { ...origin, id: "cross", eventMs: 120001, price: "101" },
  ]);
  drain();
  expect(e.market.view.select(s)(e.market.view.getState())?.close).toBe("99");
  expect(e.stats.noops).toBe(1);
  expect(e.stats.publications).toBe(
    policy === "item" ? 5 : policy === "message" ? 3 : 1,
  );
  expect(e.stats.replaced).toBe(
    policy === "item" ? 0 : policy === "message" ? 2 : 4,
  );
  if (series) {
    const key = "DEMO14USDT";
    const prices = Array.from({ length: 62 }, (_, i) => 99 + (i % 3));
    send(prices.map((price) => ({ ...tick, s: key, c: String(price) })));
    e.ingest({
      ...origin,
      generation: origin.generation + 1,
      receivedMs: t,
      channel: { type: "stream" },
      text: "{",
    });
    drain();
    expect(e.errors.at(-1)).toEqual([e.stats.messages, "obsolete"]);
    expect(series.history.get(key)).toEqual(prices.slice(-60));
  }
  const delivered = await fixture(scenario, 4000).run(
    {
      now,
      wait: async (ms) => {
        if (Math.floor(t / 16) !== Math.floor((t + ms) / 16)) drain();
        t += ms;
      },
    },
    (m) => e.ingest(m),
    new AbortController().signal,
  );
  drain();
  expect(e.market.counts().pending).toBe(0);
  expect(e.history).toHaveLength(1);
  expect(delivered).toBe({ calm: 20, proxy: 400, burst: 2000 }[scenario]);
  expect(e.stats.accepted).toBe(delivered + 6 + (series ? 62 : 0));
  expect(e.stats.rejected).toBe(series ? 3 : 2);
  expect(queued).toBeUndefined();
  expect(e.samples.length + e.stats.noops + e.stats.replaced).toBe(
    e.stats.accepted,
  );
  const result = {
    events: e.events,
    errors: e.errors,
    history: e.history,
    series: series?.history,
    counts: e.market.counts(),
    hits: e.hits,
    alerts: e.market.alerts(),
    state: e.market.view.getState(),
    messages: e.stats.messages,
  };
  e.dispose();
  return result;
}
it.each(["calm", "proxy", "burst"] as const)(
  "preserves %s semantics through final drain",
  async (scenario) => {
    const reference = await replay("message", scenario);
    for (const policy of ["item", "frame"] as const)
      expect(await replay(policy, scenario)).toEqual(reference);
  },
);

it.each(["calm", "proxy", "burst"] as const)(
  "preserves %s card history and rejects obsolete input before parsing",
  async (scenario) => {
    const reference = await replay("message", scenario, true);
    for (const policy of ["item", "frame"] as const)
      expect(await replay(policy, scenario, true)).toEqual(reference);
  },
);
