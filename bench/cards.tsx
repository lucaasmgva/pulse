"use client";
import { Profiler, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useStore } from "zustand";
import { featured } from "../src/features/feed/dashboard-data";
import { PriceCard } from "../src/features/market/price-card";
import { append } from "../src/features/market/series";
import { experiment, fixture, type Policy, type Scenario } from "./experiment";

export { calibration } from "./browser";

const now = () => performance.now();
const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
const next = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));
function q(values: number[], p: number) {
  return (
    [...values].sort((a, b) => a - b)[Math.ceil(p * values.length) - 1] ?? null
  );
}
type Engine = ReturnType<typeof experiment>;
type Metrics = {
  renders: number[];
  commits: number;
  renderMs: number;
  calls: number;
  selection: number;
  interaction: number[];
  history: Map<string, readonly number[]>;
};
function Row({
  engine,
  index,
  broad,
  metrics,
}: {
  engine: Engine;
  index: number;
  broad: boolean;
  metrics: Metrics;
}) {
  "use no memo";
  const key = featured[index];
  const view = engine.market.view;
  const select = view.select(key);
  const chosen = useStore(view, (s) => {
    const start = now();
    const result = broad ? s : select(s);
    metrics.calls++;
    metrics.selection += now() - start;
    return result;
  });
  const value =
    chosen && "close" in chosen ? chosen : chosen ? select(chosen) : undefined;
  metrics.renders[index]++;
  if (!value)
    return (
      <PriceCard
        mode="Demo"
        source="Replay"
        connection="Connected"
        state="empty"
      />
    );
  return (
    <PriceCard
      mode="Demo"
      source="Replay"
      connection="Connected"
      state="fresh"
      data={{
        base: key.slice(0, -4),
        quote: value.quoteAsset,
        open: Number(value.open),
        close: Number(value.close),
        samples: metrics.history.get(key) ?? [],
        ageSeconds: 0,
      }}
    />
  );
}
function Action() {
  const [saved, setSaved] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => setSaved((v) => !v)}
    >
      {saved ? "Saved" : "Save"}
    </button>
  );
}

export async function run(
  scenario: Scenario,
  variant: Policy | "broad" | "granular",
  duration: number,
) {
  const policy =
    variant === "broad" || variant === "granular" ? "message" : variant;
  const metrics: Metrics = {
    renders: featured.map(() => 0),
    commits: 0,
    renderMs: 0,
    calls: 0,
    selection: 0,
    interaction: [],
    history: new Map(),
  };
  const engine = experiment(
    scenario,
    policy,
    {
      now,
      request: (fn) => requestAnimationFrame(fn),
      cancel: (id) => cancelAnimationFrame(id),
    },
    document,
    false,
    {
      sample(key, value) {
        if (featured.includes(key))
          metrics.history.set(
            key,
            append(metrics.history.get(key) ?? [], value),
          );
      },
    },
  );
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const frames: number[] = [];
  let hidden = document.hidden;
  const invalidate = () => {
    hidden = true;
  };
  document.addEventListener("visibilitychange", invalidate);
  flushSync(() =>
    root.render(
      <>
        <Action />
        <Profiler
          id="cards"
          onRender={(_, phase, ms) => {
            if (phase !== "mount") {
              metrics.commits++;
              metrics.renderMs += ms;
            }
          }}
        >
          <div className="grid grid-cols-3 gap-3">
            {featured.map((symbol, index) => (
              <Row
                key={symbol}
                index={index}
                engine={engine}
                broad={variant === "broad"}
                metrics={metrics}
              />
            ))}
          </div>
        </Profiler>
      </>,
    ),
  );
  const button = host.querySelector("button");
  if (!button) throw Error("Missing action");
  const replay = fixture(scenario, duration);
  let prev = await next();
  metrics.renders.fill(0);
  metrics.calls = 0;
  metrics.selection = 0;
  const start = now();
  let raf = 0;
  function frame(t: number) {
    frames.push(t - prev);
    prev = t;
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  const actions = Array.from({ length: Math.ceil(duration / 2000) }, (_, i) => {
    const offset = i * 2000 + 15;
    return setTimeout(() => {
      const before = button.getAttribute("aria-pressed");
      button.click();
      requestAnimationFrame(() => {
        if (button.getAttribute("aria-pressed") !== before)
          metrics.interaction.push(now() - start - offset);
      });
    }, offset);
  });
  try {
    const delivered = await replay.run(
      { now, wait },
      (m) => engine.ingest(m),
      new AbortController().signal,
    );
    const pending = engine.market.counts().pending;
    await next();
    await wait(Math.max(0, start + duration - now()));
    const elapsed = now() - start;
    const after = engine.market.counts().pending;
    const { stats, samples } = engine;
    if (
      hidden ||
      after ||
      delivered !== stats.accepted ||
      stats.rejected ||
      stats.accepted !== samples.length + stats.noops + stats.replaced ||
      !metrics.commits ||
      metrics.interaction.length !== actions.length
    )
      throw Error(
        JSON.stringify({
          hidden,
          after,
          delivered,
          commits: metrics.commits,
          actions: metrics.interaction.length,
          expected: actions.length,
          stats,
        }),
      );
    return {
      scenario,
      variant,
      policy,
      elapsed,
      delivered,
      ...stats,
      evaluations: metrics.calls,
      selectorMs: metrics.selection,
      distinct: engine.distinct.size,
      n: samples.length,
      pending,
      after,
      hidden,
      p50: q(samples, 0.5),
      p95: q(samples, 0.95),
      renders: metrics.renders,
      commits: metrics.commits,
      renderMs: metrics.renderMs,
      frames: frames.length,
      frame50: q(frames, 0.5),
      frame95: q(frames, 0.95),
      frame99: q(frames, 0.99),
      slow: frames.filter((t) => t > 25).length,
      actions: metrics.interaction.length,
      interaction95: q(metrics.interaction, 0.95),
      hits: engine.hits,
      final: featured.map(
        (k) =>
          engine.market.view.select(k)(engine.market.view.getState())?.close,
      ),
    };
  } finally {
    actions.forEach(clearTimeout);
    cancelAnimationFrame(raf);
    document.removeEventListener("visibilitychange", invalidate);
    root.unmount();
    host.remove();
    engine.dispose();
  }
}
