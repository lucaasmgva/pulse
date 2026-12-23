import { readFileSync } from "node:fs";
import { q, resume } from "./entry-stats.mjs";

const text = readFileSync(process.argv[2], "utf8");
const rows = text
  .trimEnd()
  .split("\n")
  .map((line) => JSON.parse(line));
if (resume(text, rows[0].identity).length) throw Error("Incomplete series");
const trials = rows.filter((r) => r.type === "trial");
const samples = trials.flatMap((r) =>
  r.samples.map((s) => ({
    ...s,
    mode: r.mode,
    group: `${r.mode} ${r.profile} ${r.width}`,
    round: r.round,
  })),
);
const print = (s) => process.stdout.write(`${s}\n`);
const sum = (js, k) => js.reduce((n, j) => n + j[k], 0);
const count = (a, key) => a.filter((j) => j.tags.includes(key));
const chart = (s) => count(s.js, "chart")[0];
const flags = [];
function table(title, data, key, fields) {
  print(
    `\n### ${title}\n\n| Condition | n | ${Object.keys(fields).join(" | ")} |`,
  );
  print(`| --- | --- |${" --- |".repeat(Object.keys(fields).length)}`);
  for (const [name, group] of Map.groupBy(data, key)) {
    const cells = Object.entries(fields).map(([field, get]) => {
      const values = group.map(get);
      const lo = Math.min(...values),
        hi = Math.max(...values),
        mid = q(values, 0.5);
      const format = (n) => Number(n.toFixed(field === "CLS" ? 5 : 1));
      const a = q(values, 0.25),
        b = q(values, 0.75),
        d = (b - a) * 1.5;
      if (group.length === 5)
        values.forEach((v, i) => {
          if (v < a - d || v > b + d)
            flags.push(`${name} ${field} r${group[i].round}=${format(v)}`);
        });
      return lo === hi
        ? format(lo)
        : `${format(mid)} [${format(lo)}, ${format(hi)}]`;
    });
    print(`| ${name} | ${group.length} | ${cells.join(" | ")} |`);
  }
}
const name = (s) => `${s.group} ${s.kind}`;
table(
  "Document paint",
  samples.filter((s) => s.kind !== "link" && s.kind !== "switch"),
  name,
  {
    TTFB: (s) => s.ttfb,
    FCP: (s) => s.fcp,
    LCP: (s) => s.lcp,
    CLS: (s) => s.cls,
    frame95: (s) => s.p95,
  },
);
const detail = samples.filter((s) => ["cold", "warm", "link"].includes(s.kind));
table("Automatic chart", detail, name, {
  data: (s) => s.marks.data - s.start,
  request: (s) => chart(s).start - s.start,
  mount: (s) => s.marks.mount - s.start,
  curve: (s) => s.marks.curve - s.start,
  frame: (s) => s.marks.frame - s.start,
  frame95: (s) => s.p95,
});
table(
  "Home to detail interactions",
  trials,
  (r) => `${r.mode} ${r.profile} ${r.width}`,
  {
    reopen: (r) => r.actions.reopen,
    window95: (r) => q(r.actions.windows, 0.95),
    interval: (r) => r.actions.interval,
    frame95: (r) => q(r.actions.intervals, 0.95),
  },
);
table(
  "External script bytes",
  samples.filter((s) => s.kind !== "switch"),
  (s) => `${s.mode} ${s.kind}`,
  {
    transfer: (s) => sum(s.js, "transfer"),
    decoded: (s) => sum(s.js, "decoded"),
    chartT: (s) => sum(count(s.js, "chart"), "transfer"),
    chartD: (s) => sum(count(s.js, "chart"), "decoded"),
    demoT: (s) => sum(count(s.js, "demo"), "transfer"),
    demoD: (s) => sum(count(s.js, "demo"), "decoded"),
    liveT: (s) => sum(count(s.js, "live"), "transfer"),
    liveD: (s) => sum(count(s.js, "live"), "decoded"),
  },
);
print(`\nOutlier flags: ${flags.join("; ") || "none"}.`);
