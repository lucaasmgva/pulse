import { expect, it } from "vitest";
import { configure, createBook, observe } from "../alerts/engine";
import { observation } from "../coin/fixture";
import { type Message, normalize, readCatalog } from "../feed/contracts";
import { createDemo } from "../feed/demo";
import { demoBook } from "./demo";

const step = {
  symbol: "DEMO1USDT",
  seed: 42,
  generation: 1,
  reference: "100",
  elapsedMs: 0,
  receivedMs: 50,
  paused: false,
  connected: true,
};
const options = {
  profile: "calm",
  seed: 42,
  generation: 1,
  durationMs: 3000,
} as const;
const markets = readCatalog(createDemo(options).catalog);
if (!markets) throw Error("Invalid demo catalog");
const catalog = markets;
it("samples a full Top 10 around the supplied price at one-second steps", () => {
  const first = demoBook(step, catalog);
  expect(first).toMatchObject({
    source: "demo",
    stream: "demo1usdt@depth10",
    spread: "0.02",
    lastUpdateId: 0,
  });
  expect(first?.bids).toHaveLength(10);
  expect(first?.asks).toHaveLength(10);
  expect(first?.bids[0].price).toBe("99.99");
  expect(first?.asks[0].price).toBe("100.01");
  expect(demoBook({ ...step, elapsedMs: 999 }, catalog)).toEqual(first);
  for (const change of [
    { seed: 43 },
    { symbol: "DEMO2USDT" },
    { elapsedMs: 1000 },
  ]) {
    expect(demoBook({ ...step, ...change }, catalog)?.asks).not.toEqual(
      first?.asks,
    );
  }
  expect(demoBook(step, catalog)).toEqual(first);
});
it("stops on interruption and resumes directly at the current step", () => {
  for (const patch of [
    { paused: true },
    { connected: false },
    { symbol: "BTCUSDT" },
    { seed: -1 },
    { elapsedMs: -1 },
    { reference: "0" },
    { reference: "0.01" },
  ]) {
    expect(demoBook({ ...step, ...patch }, catalog)).toBeNull();
  }
  const resumed = {
    ...step,
    elapsedMs: 5000,
    receivedMs: 5050,
    generation: 2,
    reference: "103",
  };
  expect(demoBook(resumed, catalog)).toMatchObject({
    generation: 2,
    receivedMs: 5050,
    lastUpdateId: 5,
  });
  expect(demoBook(resumed, catalog)?.bids[0].price).toBe("102.99");
});
it("leaves replay, candle observations and a real alert crossing unchanged", async () => {
  async function replay(enabled: boolean) {
    const origin = { source: "demo", generation: 1 } as const;
    const feed = createDemo(options);
    let alerts = configure(createBook(origin), catalog, "create", {
      id: "a",
      symbol: step.symbol,
      mode: "demo",
      direction: "above",
      threshold: "100",
    });
    const messages: Message[] = [];
    const candles: ReturnType<typeof observation>[] = [];
    const books: ReturnType<typeof demoBook>[] = [];
    let now = 0;
    await feed.run(
      {
        now: () => now,
        wait: async (ms) => {
          now += ms;
        },
      },
      (message) => {
        messages.push(message);
        if (enabled && now % 1000 === 0)
          books.push(
            demoBook({ ...step, elapsedMs: now, receivedMs: now }, catalog),
          );
        candles.push(observation(step.symbol, "1m", step.seed, now));
      },
      new AbortController().signal,
    );
    for (const item of normalize(
      feed.crossing(now, now, false),
      origin,
      catalog,
    ).items) {
      if (!("event" in item)) throw Error("Invalid crossing");
      if (enabled)
        demoBook(
          { ...step, reference: item.event.close, elapsedMs: now },
          catalog,
        );
      alerts = observe(alerts, {
        ...origin,
        event: item.event,
        accepted: true,
        continuity: "continuous",
        freshness: "fresh",
      }).book;
    }
    return { messages, candles, alerts, books };
  }
  const baseline = await replay(false);
  const run = await replay(true);
  expect(run.books.map((book) => book?.lastUpdateId)).toEqual([0, 1, 2]);
  expect(run.alerts.alerts[0].state).toBe("triggered");
  expect({ ...run, books: [] }).toEqual(baseline);
  expect(await replay(true)).toEqual(run);
});
