import { expect, it, vi } from "vitest";
import { alertPreferences } from "../alerts/preferences";
import { type Message, readCatalog } from "./contracts";
import * as simulator from "./demo";
import { initial, startDemo } from "./diagnostic-session";

it.each([
  [500, false],
  [2999, false],
  [3000, false],
  [3001, true],
  [10000, true],
] as const)(
  "handles a delayed Calm delivery at %i ms",
  (delay, interrupted) => {
    const demo = simulator.createDemo({
      profile: "calm",
      seed: 42,
      generation: 1,
      durationMs: 60000,
    });
    const catalog = readCatalog(demo.catalog);
    if (!catalog) throw Error("Invalid catalog");
    const preferences = alertPreferences("demo", catalog);
    let emit: (message: Message) => void;
    let now = 0;
    let reading = initial;
    vi.useFakeTimers();
    vi.stubGlobal(
      "document",
      Object.assign(new EventTarget(), { hidden: false }),
    );
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.spyOn(simulator, "createDemo").mockReturnValue({
      ...demo,
      run: async (_, send) => {
        emit = send;
        return 0;
      },
    });
    const session = startDemo(
      "calm",
      42,
      (value) => {
        reading = value;
      },
      preferences,
    );
    const symbol = "DEMO14USDT";
    function send(c: string) {
      emit({
        ...demo.crossing(now, now, true),
        text: JSON.stringify({
          stream: "!miniTicker@arr",
          data: [
            {
              e: "24hrMiniTicker",
              s: symbol,
              E: now,
              o: "100",
              c,
              h: "101",
              l: "99",
              v: "1",
              q: c,
            },
          ],
        }),
      });
      vi.advanceTimersByTime(200);
    }
    try {
      send("99");
      now = 200;
      send("99");
      expect(reading.card?.samples).toEqual([99, 99]);
      session.rule("create", {
        id: "a",
        mode: "demo",
        symbol,
        direction: "above",
        threshold: "100",
      });
      now += delay;
      // Exercise both paths: sampling during silence and receiving before the next sample.
      if (delay === 10000) {
        vi.advanceTimersByTime(200);
        expect(reading.freshness).toBe("No recent updates");
        expect(reading.card?.state).toBe("stale");
      }
      send("101");
      expect(reading.epoch).toBe(interrupted ? 1 : 0);
      expect(reading.card?.samples).toEqual(
        interrupted ? [101] : [99, 99, 101],
      );
      expect(preferences.view.getState().sequence).toBe(interrupted ? 0 : 1);
      now += 200;
      send("99");
      now += 200;
      send("101");
      expect(preferences.view.getState().sequence).toBe(1);
      session.disconnect();
      expect(reading.card?.state).toBe("stale");
      expect(preferences.view.getState().alerts[0].state).toBe("triggered");
    } finally {
      session.dispose();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  },
);

it("keeps the selected series stable on unrelated ticks and starts a new window after a gap", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), { hidden: false }),
  );
  let reading = initial;
  const session = startDemo("calm", 42, (value) => {
    reading = value;
  });
  try {
    const first = reading.card;
    expect(first?.samples).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(400);
    expect(reading.accepted).toBeGreaterThan(1);
    expect(reading.card).toBe(first);
    await vi.advanceTimersByTimeAsync(1400);
    const before = reading.card;
    expect(before?.samples.length).toBeGreaterThan(1);
    session.disconnect();
    expect(reading.card?.state).toBe("stale");
    expect(reading.card?.samples).toBe(before?.samples);
    session.disconnect();
    await vi.advanceTimersByTimeAsync(200);
    expect(reading.card?.state).toBe("stale");
    expect(reading.freshness).toBe("Fresh");
    // Seed 42: DEMO14 returns at 5000 ms, sampled by the next health tick.
    await vi.advanceTimersByTimeAsync(3200);
    expect(reading.card?.state).toBe("fresh");
    expect(reading.card?.samples).toHaveLength(1);
  } finally {
    session.dispose();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
