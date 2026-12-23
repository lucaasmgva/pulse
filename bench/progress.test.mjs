import { expect, it } from "vitest";
import { checkpoint } from "./progress.mjs";
import { matrix, remaining } from "./session.mjs";

it.each(["engine", "cards", "subscriptions", "screen", "favorites"])(
  "resumes %s in order without duplicates",
  (kind) => {
    const plan = matrix(kind);
    expect(plan).toHaveLength(kind === "engine" || kind === "cards" ? 30 : 20);
    expect(new Set(plan.map((row) => JSON.stringify(row))).size).toBe(
      plan.length,
    );
    const rows = plan.map((row) => ({
      ...row,
      hidden: false,
      elapsed: 30000,
      ...(row.profile
        ? {
            accepted: 20,
            selections: 15,
            dom: 400,
            frames: 250,
            latencies: Array(kind === "screen" ? 18 : 24).fill(10),
          }
        : {
            policy: kind === "subscriptions" ? "message" : row.variant,
            after: 0,
            rejected: 0,
            delivered: row.scenario === "proxy" ? 3000 : 15000,
            accepted: row.scenario === "proxy" ? 3000 : 15000,
            n: row.scenario === "proxy" ? 3000 : 15000,
            noops: 0,
            replaced: 0,
          }),
    }));
    expect(remaining(kind, rows.slice(0, 3), 2)).toEqual(plan.slice(3, 5));
    expect(remaining(kind, rows, 1)).toEqual([]);
    for (const bad of [
      [rows[1]],
      [rows[0], rows[0]],
      [{ ...rows[0], hidden: true }],
    ])
      expect(() => remaining(kind, bad, 1)).toThrow();
    expect(() => remaining(kind, [], 0)).toThrow();
  },
);

it("accepts complete trial lines only once and rejects inconsistent results", () => {
  const record = {
    round: 1,
    scenario: "proxy",
    variant: "message",
    policy: "message",
    accepted: 3000,
    delivered: 3000,
    actions: 15,
    n: 3000,
    replaced: 0,
    noops: 0,
    hidden: false,
    after: 0,
    rejected: 0,
    elapsed: 30000,
    commits: 12,
    final: ["1", "2", "3", "4", "5", "6"],
    hits: [],
  };
  const line = `${JSON.stringify(record)}\n`;
  const first = `${JSON.stringify({ browser: "test" })}\n${line}`;
  expect(checkpoint(first)).toHaveLength(2);
  expect(() => checkpoint(first + line)).toThrow();
  expect(() => checkpoint(first.slice(0, -1))).toThrow();
  for (const change of [
    { hidden: true },
    { delivered: 1 },
    { after: 10 },
    { final: ["2", "2", "3", "4", "5", "6"] },
  ])
    expect(() =>
      checkpoint(
        `${first}${JSON.stringify({ ...record, round: 2, ...change })}\n`,
      ),
    ).toThrow();
});
