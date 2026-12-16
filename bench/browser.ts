import { experiment, fixture, type Policy, type Scenario } from "./experiment";

const now = () => performance.now();
const clock = {
  now,
  request: (fn: () => void) => requestAnimationFrame(fn),
  cancel: (id: number) => cancelAnimationFrame(id),
};
const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
const next = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));
function percentile(values: number[], q: number) {
  return values.sort((a, b) => a - b)[Math.ceil(q * values.length) - 1] ?? null;
}
export async function run(
  scenario: Scenario,
  policy: Policy,
  duration = 30000,
) {
  let hidden = document.hidden;
  const invalidate = () => {
    hidden = true;
  };
  document.addEventListener("visibilitychange", invalidate);
  const e = experiment(scenario, policy, clock, document);
  const intervals: number[] = [];
  let previous = 0;
  const replay = fixture(scenario, duration);
  const start = now();
  try {
    const delivered = await replay.run(
      { now, wait },
      (m) => {
        if (previous) intervals.push(m.receivedMs - previous);
        previous = m.receivedMs;
        e.ingest(m);
      },
      new AbortController().signal,
    );
    const pending = e.market.counts().pending;
    await next();
    const after = e.market.counts().pending;
    await wait(Math.max(0, start + duration - now()));
    const elapsed = now() - start;
    const { stats, samples } = e;
    if (
      hidden ||
      after ||
      stats.accepted !== delivered ||
      stats.accepted !== stats.noops + stats.replaced + samples.length ||
      stats.rejected
    )
      throw new Error("Invalid exposure or accounting");
    return {
      scenario,
      policy,
      elapsed,
      delivered,
      ...stats,
      distinct: e.distinct.size,
      n: samples.length,
      pending,
      after,
      p50: percentile(samples, 0.5),
      p95: percentile(samples, 0.95),
      gap50: percentile(intervals, 0.5),
      gap99: percentile(intervals, 0.99),
      hidden,
    };
  } finally {
    document.removeEventListener("visibilitychange", invalidate);
    e.dispose();
  }
}
export async function calibration() {
  const intervals = [];
  let prev = await next();
  for (let i = 0; i < 120; i++) {
    const t = await next();
    intervals.push(t - prev);
    prev = t;
  }
  return {
    p50: percentile(intervals, 0.5),
    p95: percentile(intervals, 0.95),
    p99: percentile(intervals, 0.99),
  };
}
