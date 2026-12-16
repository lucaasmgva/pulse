import { expect, it, vi } from "vitest";
import { initial, startDemo } from "./diagnostic-session";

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
