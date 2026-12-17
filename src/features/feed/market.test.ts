import { expect, it, vi } from "vitest";
import { type Message, readCatalog } from "./contracts";
import { createDemo } from "./demo";
import { createMarket } from "./market";

const origin = { source: "demo", generation: 1 } as const;
const demo = createDemo({
  profile: "burst",
  seed: 42,
  generation: 1,
  durationMs: 4000,
});
const parsed = readCatalog(demo.catalog);
if (!parsed) throw new Error("Invalid demo catalog");
const catalog = parsed;
const symbols = [...catalog.keys()];
const [a, b] = symbols;
const rule = {
  id: "a",
  mode: "demo",
  symbol: a,
  direction: "above",
  threshold: "100",
};
class Visibility extends EventTarget {
  hidden = false;
  change(hidden: boolean) {
    this.hidden = hidden;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}
function setup() {
  const visibility = new Visibility();
  let time = 0;
  const market = createMarket({
    origin,
    catalog,
    symbols,
    visibility,
    now: () => time,
    maxAgeMs: 500,
    silenceMs: 1000,
    assess: () => ({ accepted: true, freshness: "fresh" }),
  });
  const { view } = market;
  const read = (symbol = a) => view.select(symbol)(view.getState());
  const send = (
    values: string[],
    symbol = a,
    volume = "1",
    patch: Partial<Message> = {},
  ) => {
    const data = values.map((c) => ({
      s: symbol,
      c,
      E: 1000,
      e: "24hrMiniTicker",
      o: "99",
      h: "101",
      l: "99",
      v: volume,
      q: "99",
    }));
    const message: Message = {
      ...origin,
      receivedMs: time,
      channel: { type: "stream" },
      text: JSON.stringify({ stream: "!miniTicker@arr", data }),
    };
    return market.ingest({ ...message, ...patch });
  };
  return {
    market,
    visibility,
    view,
    read,
    send,
    advance: (ms: number) => {
      time += ms;
    },
  };
}
it("navigation, interval and late history never change the crossing event", () => {
  function run(navigate: boolean) {
    const { market, send, read } = setup();
    market.rule("create", rule);
    expect(send(["99"]).triggers).toHaveLength(0);
    if (navigate) {
      for (const interval of ["1m", "5m"] as const) {
        const end = interval === "1m" ? 59999 : 299999;
        const k = {
          s: a,
          t: 0,
          T: end,
          i: interval,
          x: false,
          o: "99",
          c: "101",
          h: "101",
          l: "99",
          v: "1",
          q: "101",
        };
        const text = JSON.stringify({
          stream: `${a.toLowerCase()}@kline_${interval}`,
          data: { e: "kline", E: 1000, s: a, k },
        });
        expect(send([], a, "1", { text }).triggers).toEqual([]);
        expect(
          send([], a, "1", {
            channel: { type: "history", symbol: a, interval },
            text: JSON.stringify([
              [0, "99", "101", "99", "101", "1", end, "101", 1, "0", "0", "0"],
            ]),
          }).triggers,
        ).toEqual([]);
      }
      market.updateKeys([b]);
      market.updateKeys(symbols);
    }
    expect(send(["99"]).triggers).toEqual([]);
    expect(read()?.close).toBe("99");
    const fired = send(["101"]).triggers;
    expect(fired).toHaveLength(1);
    market.dispose();
    return fired;
  }
  expect(run(true)).toEqual(run(false));
});
it("records the same crossing before publication with one or three messages", () => {
  function replay(groups: string[][]) {
    const { market, send, read, view } = setup();
    send(["99"]);
    market.rule("create", rule);
    const publications: (string | undefined)[] = [];
    const stop = view.subscribe(() => {
      expect(market.alerts()[0].state).toBe("triggered");
      publications.push(read()?.close);
    });
    const results = groups.map((group) => send(group));
    stop();
    const state = {
      accepted: results.flatMap((r) => r.accepted),
      triggers: results.flatMap((r) => r.triggers),
      price: read(),
      alerts: market.alerts(),
    };
    market.dispose();
    return { state, publications };
  }
  const one = replay([["99", "101", "99"]]);
  const three = replay([["99"], ["101"], ["99"]]);
  expect(one.state).toEqual(three.state);
  expect(one.state.accepted.map((p) => p.close)).toEqual(["99", "101", "99"]);
  expect(one.state.triggers).toEqual([
    { ...origin, id: "a", price: "101", eventMs: 1000 },
  ]);
  expect(one.state.price?.close).toBe("99");
  expect(one.publications).toEqual([]);
  expect(three.publications).toEqual(["101", "99"]);
});

it("keeps published rows immutable and notifies only changed fields", () => {
  const { market, view, send, read } = setup();
  const separate = setup();
  send(["99"]);
  send(["101"], b);
  send(["99"], symbols[80]);
  const old = view.getState();
  const other = read(b);
  const select = view.select(a);
  const close = vi.fn();
  const row = vi.fn();
  const off = view.subscribe((s) => select(s)?.close, close);
  const offRow = view.subscribe(select, row);
  send(["99"]);
  expect(view.getState()).toBe(old);
  send(["99"], a, "2");
  expect(row).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  send(["101"]);
  expect(close).toHaveBeenCalledTimes(1);
  expect(read(b)).toBe(other);
  expect(view.getState()[1]).toBe(old[1]);
  expect(select(old)?.close).toBe("99");
  for (const item of [old, old[0], select(old)])
    expect(Object.isFrozen(item)).toBe(true);
  expect(separate.read()).toBeUndefined();
  off();
  offRow();
  send(["99"]);
  expect(close).toHaveBeenCalledTimes(1);
  market.dispose();
  separate.market.dispose();
});

it("uses the logical quote for edits and rearming before visible reconciliation", () => {
  const { market, visibility, send, read, view } = setup();
  send(["99"]);
  market.rule("create", rule);
  visibility.change(true);
  const listener = vi.fn();
  const off = view.subscribe(listener);
  expect(send(["101"]).triggers).toHaveLength(1);
  market.rule("rearm", "a");
  expect(market.alerts()[0].state).toBe("beyond");
  market.rule("edit", { ...rule, threshold: "100.5" });
  expect(market.alerts()[0].state).toBe("beyond");
  expect(send(["102"]).triggers).toEqual([]);
  expect(read()?.close).toBe("99");
  expect(listener).not.toHaveBeenCalled();
  visibility.change(false);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(read()?.close).toBe("102");
  off();
  market.dispose();
});

it("bounds hidden backlog during replay and releases keys and listeners on disposal", async () => {
  const { market, visibility, view, send, advance } = setup();
  const remove = vi.spyOn(visibility, "removeEventListener");
  visibility.change(true);
  let t = 0;
  let accepted = 0;
  const listener = vi.fn();
  const off = view.subscribe(listener);
  const delivered = await demo.run(
    {
      now: () => t,
      wait: async (ms) => {
        t += ms;
        advance(ms);
      },
    },
    (message) => {
      accepted += market.ingest(message).accepted.length;
      expect(market.counts().pending).toBeLessThanOrEqual(300);
    },
    new AbortController().signal,
  );
  expect(delivered).toBe(2000);
  expect(accepted).toBe(2000);
  for (let i = 0; i < 200; i++) {
    send(["99"], a);
    send(["101"], `UNKNOWN${i}`);
  }
  market.updateKeys([a, "UNKNOWN"]);
  expect(market.counts()).toEqual({ active: 1, pending: 1, logical: 1 });
  expect(listener).not.toHaveBeenCalled();
  visibility.change(false);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(market.counts().pending).toBe(0);
  off();
  market.dispose();
  market.dispose();
  expect(remove).toHaveBeenCalledTimes(1);
  expect(market.counts()).toEqual({ active: 0, pending: 0, logical: 0 });
  expect(send(["99"]).accepted).toEqual([]);
  visibility.change(false);
  expect(view.getState()).toBe(view.getInitialState());
});

it("does not cross a silent interval or replay an old hidden backlog", () => {
  const { market, visibility, send, read, advance } = setup();
  send(["99"]);
  market.rule("create", rule);
  visibility.change(true);
  send(["98"]);
  advance(1001);
  visibility.change(false);
  expect(market.alerts()[0].state).toBe("pending");
  expect(read()?.close).toBe("99");
  expect(send(["101"]).triggers).toEqual([]);
  send(["99"]);
  market.interrupt();
  expect(send(["101"]).triggers).toEqual([]);
  market.dispose();
});

it("retains alert coverage outside selection until the final rule fires", () => {
  const { market, send, read } = setup();
  send(["99"]);
  market.rule("create", rule);
  market.updateKeys([b]);
  expect(market.counts().active).toBe(2);
  expect(read()).toBeUndefined();
  expect(send(["101"]).triggers).toHaveLength(1);
  expect(market.counts().active).toBe(1);
  expect(read()).toBeUndefined();
  expect(send(["99"]).accepted).toEqual([]);
  market.dispose();
});

it("distinguishes isolated silence from loss of the entire stream", () => {
  const { market, send, advance } = setup();
  market.updateKeys([a]);
  send(["99"]);
  market.rule("create", rule);
  advance(700);
  expect(send(["99"], b).accepted).toEqual([]);
  advance(700);
  expect(send(["101"]).triggers).toHaveLength(1);
  market.dispose();
});

it("rejects stale, malformed and obsolete input without extending continuity", () => {
  const { market, send, advance, read } = setup();
  send(["99"]);
  market.rule("create", rule);
  advance(800);
  for (const patch of [
    { generation: 0 },
    { text: "{" },
    { receivedMs: 0 },
    { source: "binance" },
  ] satisfies Partial<Message>[]) {
    expect(send(["101"], a, "1", patch).accepted).toEqual([]);
  }
  expect(read()?.close).toBe("99");
  advance(250);
  expect(send(["101"]).triggers).toEqual([]);
  expect(market.alerts()[0].state).toBe("beyond");
  market.dispose();
});

it("publishes once per changed multi-symbol packet and skips unchanged snapshots", async () => {
  const { market, view, advance } = setup();
  const listener = vi.fn();
  const off = view.subscribe(listener);
  let time = 0;
  await demo.run(
    {
      now: () => time,
      wait: async (ms) => {
        time += ms;
        advance(ms);
      },
    },
    (m) => {
      const before = listener.mock.calls.length;
      expect(market.ingest(m).accepted).toHaveLength(100);
      expect(listener).toHaveBeenCalledTimes(before + 1);
      const snapshot = view.getState();
      market.ingest(m);
      expect(view.getState()).toBe(snapshot);
    },
    new AbortController().signal,
  );
  expect(listener).toHaveBeenCalledTimes(20);
  off();
  market.dispose();
});
