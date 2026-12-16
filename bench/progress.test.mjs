import { expect, it } from "vitest";
import { checkpoint } from "./progress.mjs";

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
