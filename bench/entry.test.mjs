import { expect, it } from "vitest";
import { cls, plan, q, resume } from "./entry-stats.mjs";

it("keeps the worst shift window, splitting on gaps and duration", () => {
  expect(cls([])).toBe(0);
  expect(
    cls([
      [100, 1],
      [1050, 2],
      [2050, 2],
    ]),
  ).toBe(3);
  expect(cls(Array.from({ length: 7 }, (_, i) => [i * 900, 1]))).toBe(6);
});
it("uses nearest rank without discarding tails", () => {
  expect(q([2, 100, 1], 0.95)).toBe(100);
  expect(() => q([null], 0.5)).toThrow();
});
it("keeps failures and resumes only the first missing ordered condition", () => {
  const rows = plan();
  expect(new Set(rows.map((r) => r.key)).size).toBe(40);
  const batch = { identity: "A", type: "batch", hzMs: 16.7 };
  const fail = { identity: "A", type: "failure", key: rows[0].key };
  const trial = {
    ...rows[0],
    identity: "A",
    type: "trial",
    samples: Array(4).fill({ hidden: false, errors: [], js: [1], p95: 17 }),
    actions: { windows: Array(12).fill(1) },
  };
  const text = [batch, fail, trial]
    .map((r) => `${JSON.stringify(r)}\n`)
    .join("");
  expect(resume(text, "A")).toEqual(rows.slice(1));
  for (const invalid of [
    text.slice(0, -1),
    text + text,
    text.replace("16.7", "30"),
    text.replace("17", "null"),
  ])
    expect(() => resume(invalid, "A")).toThrow();
  expect(() => resume(text, "B")).toThrow();
});
