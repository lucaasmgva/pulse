import { expect, it, vi } from "vitest";
import { GET } from "../../app/api/snapshot/route";
import { type Message, readCatalog } from "./contracts";
import { decodeSnapshot, demoData, featured } from "./dashboard-data";
import { readDashboard } from "./dashboard-server";
import { createMarket } from "./market";
import { reconciliation } from "./reconcile";

const [a, b] = featured;
const initial = demoData("calm", false);
const origin = { source: "demo", generation: 1 } as const;
const snapshot = (price: string): Message => ({
  ...origin,
  channel: { type: "snapshot" },
  receivedMs: 0,
  text: JSON.stringify(
    [a, b].map((symbol) => ({
      symbol,
      lastPrice: price,
      openPrice: "99",
      highPrice: "110",
      lowPrice: "98",
      volume: "1",
      quoteVolume: "100",
      openTime: 0,
      closeTime: 86400000,
    })),
  ),
});
function setup() {
  const catalog = readCatalog({ symbols: initial.catalog });
  if (!catalog) throw Error("catalog");
  const m = createMarket({
    origin,
    catalog,
    now: () => 0,
    visibility: Object.assign(new EventTarget(), { hidden: false }),
    symbols: [a, b],
    maxAgeMs: 1000,
    silenceMs: 2000,
    assess: () => ({ accepted: true, freshness: "fresh" }),
  });
  m.beginSnapshot()(snapshot("99"), 0);
  m.rule("create", {
    id: "a",
    mode: "demo",
    symbol: a,
    direction: "above",
    threshold: "100",
  });
  const read = (key = a) => m.view.select(key)(m.view.getState())?.close;
  const tick = (c: string, generation = 1) =>
    m.ingest({
      ...origin,
      generation,
      channel: { type: "stream" },
      receivedMs: 0,
      text: JSON.stringify({
        stream: "!miniTicker@arr",
        data: [
          {
            s: a,
            e: "24hrMiniTicker",
            E: 1,
            c,
            o: "99",
            l: "98",
            h: "110",
            v: "1",
            q: "100",
          },
        ],
      }),
    });
  return { m, read, tick };
}
it("publishes identical values with their accepted source, not late REST or rejected ticks", () => {
  const { m, tick } = setup();
  const select = m.view.select(a);
  const row = () => select(m.view.getState());
  const close = vi.fn();
  const off = m.view.subscribe((s) => select(s)?.close, close);
  const finish = m.beginSnapshot();
  expect(row()).toMatchObject({ kind: "snapshot", close: "99" });
  tick("99");
  const observed = row();
  expect(observed).toMatchObject({ kind: "price", close: "99" });
  tick("101", 0);
  tick("bad");
  expect(finish(snapshot("102"), 1)).toEqual([b]);
  expect(row()).toBe(observed);
  expect(close).not.toHaveBeenCalled();
  off();
  m.dispose();
});
it("corrects a silent key only on proven post-activation data without arming alerts", () => {
  const { m, read } = setup();
  m.beginSnapshot()(snapshot("101"), null);
  expect(read()).toBe("99");
  m.beginSnapshot()(snapshot("101"), 10);
  expect(read()).toBe("101");
  expect(m.alerts()[0].state).toBe("pending");
});
it("preserves concurrent and prior ticks but corrects independent keys", () => {
  const { m, read, tick } = setup();
  const apply = m.beginSnapshot();
  tick("102");
  expect(apply(snapshot("101"), 20)).toEqual([b]);
  expect(read()).toBe("102");
  expect(read(b)).toBe("101");
  m.beginSnapshot()(snapshot("99"), 0);
  expect(read()).toBe("102");
});
it("invalidates obsolete reads on replacement, source mismatch and generation change", () => {
  const { m, read } = setup();
  const first = m.beginSnapshot();
  const second = m.beginSnapshot();
  expect(first(snapshot("101"), 0)).toEqual([]);
  expect(second({ ...snapshot("102"), source: "binance" }, 0)).toEqual([]);
  m.nextGeneration(2);
  expect(second(snapshot("101"), 0)).toEqual([]);
  expect(read()).toBe("99");
});
it("deduplicates, bounds failures and recovers without promoting cached data", async () => {
  vi.useFakeTimers();
  try {
    const { m, read } = setup();
    const load = vi.fn(async (signal: AbortSignal) => {
      signal.throwIfAborted();
      return Response.json({ ...origin, ageMs: 0, text: snapshot("101").text });
    });
    const r = reconciliation(m, () => 0, load);
    load.mockResolvedValueOnce(
      Response.json(
        { ...origin, ageMs: 0, text: snapshot("101").text },
        { headers: { Age: "60" } },
      ),
    );
    const p = r.activate(origin);
    expect(r.activate(origin)).toBe(p);
    expect(await p).toEqual([]);
    load.mockResolvedValueOnce(new Response(null, { status: 429 }));
    await r.activate(origin);
    load.mockImplementationOnce(
      (signal) =>
        new Promise<Response>((_, reject) =>
          signal.addEventListener("abort", () => reject(Error("timeout"))),
        ),
    );
    const timed = r.activate(origin);
    await vi.advanceTimersByTimeAsync(2501);
    await timed;
    expect(read()).toBe("99");
    expect(load).toHaveBeenCalledTimes(3);
    load.mockRejectedValueOnce(Error("offline"));
    const retry = r.activate(origin);
    await vi.advanceTimersByTimeAsync(301);
    await retry;
    expect(read()).toBe("101");
    expect(load).toHaveBeenCalledTimes(5);
  } finally {
    vi.useRealTimers();
  }
});
it("never infers a crossing across a disconnection", () => {
  const { m, tick } = setup();
  tick("99");
  m.nextGeneration(2);
  expect(tick("101", 2).triggers).toEqual([]);
  tick("99", 2);
  expect(tick("101", 2).triggers).toHaveLength(1);
});
it("validates server data, missing prices, native BTC quotes and the restricted route", async () => {
  const data = await readDashboard("calm", false, AbortSignal.timeout(2000));
  expect(decodeSnapshot(data)).toHaveLength(30);
  const call = vi.fn(async (url: Parameters<typeof fetch>[0]) =>
    Response.json(
      new URL(String(url)).pathname.endsWith("/exchangeInfo")
        ? {
            symbols: data.catalog.map((row) => ({ ...row, quoteAsset: "BTC" })),
          }
        : JSON.parse(snapshot("99").text),
    ),
  );
  const live = await readDashboard(
    "calm",
    false,
    AbortSignal.timeout(2000),
    call,
  );
  expect(call).toHaveBeenCalledTimes(2);
  expect(live.ageMs).toBeNull();
  expect(decodeSnapshot(live)[0].market.quoteAsset).toBe("BTC");
  expect(decodeSnapshot({ ...data, text: "[]" })).toEqual([]);
  expect(
    (
      await GET(
        new Request("http://localhost/api/snapshot?profile=calm&url=bad"),
      )
    ).status,
  ).toBe(400);
  const result = await GET(
    new Request("http://localhost/api/snapshot?profile=calm"),
  );
  expect(result.headers.get("cache-control")).toContain("no-store");
});
