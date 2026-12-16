import { expect, it } from "vitest";
import { type Message, normalize, readCatalog } from "./contracts";
import { createDemo, profiles } from "./demo";

const options = {
  profile: "calm",
  seed: 42,
  generation: 1,
  durationMs: 4000,
} as const;
function virtualClock(lag = 0) {
  let now = 17;
  return {
    now: () => now,
    wait: async (ms: number) => {
      now += ms + lag;
    },
  };
}
async function collect(demo: ReturnType<typeof createDemo>, lag = 0) {
  const messages: Message[] = [];
  const delivered = await demo.run(
    virtualClock(lag),
    (m) => messages.push(m),
    new AbortController().signal,
  );
  return { messages, delivered };
}

it.each(["calm", "burst"] as const)(
  "replays %s with identical packet boundaries, cadence and payloads",
  async (profile) => {
    const demo = createDemo({ ...options, profile });
    const { messages, delivered } = await collect(demo);
    expect(await collect(demo)).toEqual({ messages, delivered });
    const delayed = await collect(createDemo({ ...options, profile }), 60);
    expect(delayed.messages.map((m) => m.text)).toEqual(
      messages.map((m) => m.text),
    );
    expect(delayed.messages[1].receivedMs).toBeGreaterThan(
      messages[1].receivedMs,
    );
    expect(
      (await collect(createDemo({ ...options, profile, seed: 43 }))).messages[0]
        .text,
    ).not.toBe(messages[0].text);
    const catalog = readCatalog(demo.catalog);
    if (!catalog) throw new Error("Missing demo catalog");
    expect(catalog.size).toBe(profile === "calm" ? 30 : 300);
    expect(messages).toHaveLength(20);
    let validated = 0;
    for (const [i, message] of messages.entries()) {
      expect(message.receivedMs - 17).toBe(
        profile === "calm" ? 200 * i : Math.floor(i / 10) * 2000 + (i % 10) * 5,
      );
      const batch = normalize(
        message,
        { source: "demo", generation: 1 },
        catalog,
      );
      expect(batch.items).toHaveLength(profiles[profile].items);
      validated += batch.items.filter(
        (item) => "event" in item && item.event.kind === "price",
      ).length;
    }
    expect(delivered).toBe(profile === "calm" ? 20 : 2000);
    expect(validated).toBe(delivered);
  },
);
it("connects the baseline history and snapshot to every demo pair", () => {
  const demo = createDemo(options);
  const catalog = readCatalog(demo.catalog);
  if (!catalog) throw new Error("Missing demo catalog");
  const origin = { source: "demo", generation: 1 } as const;
  const batch = normalize(demo.snapshot(1), origin, catalog);
  expect(batch.items).toHaveLength(catalog.size);
  for (const item of batch.items) {
    if (!("event" in item) || item.event.kind !== "snapshot")
      throw new Error("Expected snapshot");
    const { market, close, closeMs } = item.event;
    const history = normalize(demo.history(market.symbol, 2), origin, catalog);
    expect(history.items).toMatchObject([
      { event: { kind: "candle", market, close, closeMs } },
    ]);
  }
  expect(() => demo.history("UNKNOWN", 1)).toThrow(RangeError);
});
it("stops before delivery when a pending wait is cancelled", async () => {
  const controller = new AbortController();
  const messages: Message[] = [];
  const delivered = await createDemo(options).run(
    {
      now: () => 0,
      wait: async (_, signal) => {
        expect(signal).toBe(controller.signal);
        controller.abort();
      },
    },
    (m) => messages.push(m),
    controller.signal,
  );
  expect(delivered).toBe(1);
  expect(messages).toHaveLength(1);
});
it("bounds the seed, duration and partial bursts", async () => {
  for (const patch of [
    { seed: -1 },
    { seed: 2 ** 32 },
    { durationMs: 0 },
    { durationMs: 60001 },
  ])
    expect(() => createDemo({ ...options, ...patch })).toThrow(RangeError);
  expect(
    (await collect(createDemo({ ...options, profile: "burst", durationMs: 6 })))
      .delivered,
  ).toBe(200);
});
