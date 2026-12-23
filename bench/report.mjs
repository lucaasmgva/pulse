import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { checkpoint } from "./progress.mjs";
import { fingerprint, remaining } from "./session.mjs";

const hash = fingerprint();
const quantile = (values, p) =>
  values.slice().sort((a, b) => a - b)[Math.ceil(p * values.length) - 1];
const format = (n) => Number(n.toFixed(3));
for (const file of process.argv.slice(2)) {
  const text = readFileSync(file, "utf8");
  const rows = text
    .trimEnd()
    .split("\n")
    .map((line) => JSON.parse(line));
  const { id, kind, build, browser } = rows[0];
  if (
    !browser ||
    !build ||
    !text.endsWith("\n") ||
    rows.some(
      (r) =>
        r.id !== id || r.kind !== kind || r.hash !== hash || r.build !== build,
    )
  )
    throw Error("Incompatible evidence");
  if (kind === "cards" || kind === "subscriptions") checkpoint(text);
  const trials = rows.filter((r) => r.round);
  if (remaining(kind, trials, 1).length) throw Error("Incomplete matrix");
  const table = kind === "screen" || kind === "favorites";
  const metrics = table
    ? [
        "dom",
        "model",
        "filter",
        "selections",
        "accepted",
        "frames",
        "frame95",
        "latency95",
        ...(kind === "favorites" ? ["favorite95"] : []),
      ]
    : [
        "messages",
        "accepted",
        "publications",
        "replaced",
        "noops",
        "pending",
        "after",
        "copied",
        "evaluations",
        "selectorMs",
        "costMs",
        "p50",
        "p95",
        ...(kind === "engine"
          ? []
          : ["renders", "commits", "renderMs", "interaction95", "frame95"]),
      ];
  const groups = Map.groupBy(trials, (r) =>
    table
      ? `${r.profile} ${r.full ? "full" : "virtual"}`
      : `${r.scenario} ${r.variant}`,
  );
  const flags = [];
  process.stdout.write(
    `\n### ${kind}\n\n[${basename(file)}](../bench/${basename(file)}) · ${build} · ${browser}\n\n`,
  );
  for (let start = 0; start < metrics.length; start += 6) {
    const fields = metrics.slice(start, start + 6);
    process.stdout.write(
      `| Condition | ${fields.join(" | ")} |\n| --- |${" --- |".repeat(fields.length)}\n`,
    );
    for (const [key, group] of groups) {
      if (group.length !== 5) throw Error(key);
      const values = fields.map((field) => {
        const v = group.map((r) =>
          field === "renders"
            ? r.renders.reduce((a, b) => a + b, 0)
            : field === "favorite95"
              ? quantile(
                  r.latencies.filter((_, i) => i % 8 >= 6),
                  0.95,
                )
              : r[field],
        );
        if (!v.every(Number.isFinite)) throw Error(field);
        const q1 = quantile(v, 0.25),
          q3 = quantile(v, 0.75),
          margin = 1.5 * (q3 - q1);
        v.forEach((n, i) => {
          if (n < q1 - margin || n > q3 + margin)
            flags.push(`${key} ${field} r${group[i].round}=${format(n)}`);
        });
        const lo = Math.min(...v),
          hi = Math.max(...v);
        return lo === hi
          ? format(lo)
          : `${format(quantile(v, 0.5))} [${format(lo)}, ${format(hi)}]`;
      });
      process.stdout.write(`| ${key} | ${values.join(" | ")} |\n`);
    }
    process.stdout.write("\n");
  }
  process.stdout.write(`Outlier flags: ${flags.join("; ") || "none"}.\n`);
}
