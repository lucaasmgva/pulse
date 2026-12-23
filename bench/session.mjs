import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";
import { checkpoint } from "./progress.mjs";

export function matrix(kind) {
  const rows = [];
  const variants =
    kind === "subscriptions"
      ? ["granular", "broad"]
      : ["item", "message", "frame"];
  for (let round = 1; round <= 5; round++) {
    if (kind === "screen" || kind === "favorites") {
      for (const profile of ["calm", "burst"])
        for (const full of round % 2 ? [true, false] : [false, true])
          rows.push({ round, profile, full });
    } else {
      for (const scenario of round % 2
        ? ["proxy", "burst"]
        : ["burst", "proxy"])
        for (let i = 0; i < variants.length; i++)
          rows.push({
            round,
            scenario,
            variant: variants[(i + round - 1) % variants.length],
          });
    }
  }
  return rows;
}

export function remaining(kind, rows, limit) {
  const plan = matrix(kind);
  if (!Number.isInteger(limit) || limit < 1) throw Error("Invalid batch size");
  for (const [index, row] of rows.entries()) {
    const expected = plan[index];
    if (
      !expected ||
      Object.entries(expected).some(([k, v]) => row[k] !== v) ||
      row.hidden !== false ||
      !Number.isFinite(row.elapsed) ||
      row.elapsed <= 0
    )
      throw Error(`Unexpected trial ${index + 1}`);
    if (row.profile) {
      if (
        !(
          row.accepted > 0 &&
          row.selections > 0 &&
          row.dom > 0 &&
          row.frames > 0
        ) ||
        row.latencies?.length !== (kind === "favorites" ? 24 : 18)
      )
        throw Error("Invalid table trial");
    } else if (
      row.after !== 0 ||
      row.rejected !== 0 ||
      row.elapsed < 29700 ||
      row.elapsed > 30300 ||
      row.delivered !== (row.scenario === "proxy" ? 3000 : 15000) ||
      row.accepted !== row.delivered ||
      row.n + row.noops + row.replaced !== row.accepted ||
      row.policy !== (kind === "subscriptions" ? "message" : row.variant)
    )
      throw Error("Invalid replay trial");
  }
  return plan.slice(rows.length, rows.length + limit);
}

export function fingerprint() {
  const h = createHash("sha256");
  const files = execFileSync("git", [
    "ls-files",
    "-co",
    "--exclude-standard",
    "-z",
    "--",
    "src",
    "bench",
    "package.json",
    "pnpm-lock.yaml",
    "next.config.ts",
    "tsconfig.json",
    "postcss.config.mjs",
    ".node-version",
  ])
    .toString()
    .split("\0");
  for (const file of files.filter((f) => f && !f.endsWith(".jsonl")).sort())
    h.update(file)
      .update("\0")
      .update(readFileSync(resolve(file)));
  return h.digest("hex");
}

export function session(kind) {
  const option = (name) =>
    process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
  const resume = option("resume");
  if (resume !== undefined && !/^experiment-[\w-]{6}$/.test(resume))
    throw Error("Invalid session name");
  const root = resolve(".next");
  mkdirSync(root, { recursive: true });
  const cwd = resume
    ? join(root, resume)
    : mkdtempSync(join(root, "experiment-"));
  const id = basename(cwd);
  const output = resolve("bench", `${kind}-${id}.jsonl`);
  const hash = fingerprint();
  const text = resume ? readFileSync(output, "utf8") : "";
  if (resume && !text.endsWith("\n")) throw Error("Incomplete checkpoint");
  const prior = resume
    ? text
        .trim()
        .split(/\r?\n/)
        .map((line) => JSON.parse(line))
    : [];
  const build = () => readFileSync(join(cwd, ".next/BUILD_ID"), "utf8").trim();
  if (
    resume &&
    (!prior[0]?.browser ||
      prior.some(
        (r) =>
          r.id !== id ||
          r.kind !== kind ||
          r.hash !== hash ||
          r.node !== process.version ||
          r.build !== build() ||
          (!r.browser && !r.round && r.scenario !== "calm"),
      ))
  )
    throw Error("Incompatible session");
  const cards = kind === "cards" || kind === "subscriptions";
  if (resume && cards) checkpoint(text);
  const done = prior.filter((r) => r.round);
  const total = matrix(kind).length;
  const batch = remaining(kind, done, Number(option("limit") ?? total));
  if (!resume) writeFileSync(output, "", { flag: "wx" });
  process.stdout.write(
    `Session ${id}: ${done.length}/${total} saved, ${batch.length} planned\n`,
  );
  if (!batch.length) process.exit(0);
  function record(data) {
    const row = {
      id,
      kind,
      hash,
      node: process.version,
      build: build(),
      at: new Date().toISOString(),
      ...data,
    };
    if (
      row.browser &&
      prior.length &&
      (row.browser !== prior[0].browser ||
        String(row.display) !== String(prior[0].display) ||
        Math.abs(row.calibration.p50 - prior[0].calibration.p50) > 1)
    )
      throw Error("Calibration changed");
    if (row.round) {
      remaining(kind, [...done, row], 1);
      if (cards)
        checkpoint(
          `${[...prior, row].map((r) => JSON.stringify(r)).join("\n")}\n`,
        );
      done.push(row);
    }
    appendFileSync(output, `${JSON.stringify(row)}\n`, { flush: true });
    prior.push(row);
    if (row.round)
      process.stdout.write(`${id} saved ${done.length}/${total}\n`);
  }
  return { cwd, output, resume, prior, batch, total, record };
}
