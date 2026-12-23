export function cls(shifts) {
  let best = 0,
    start = 0,
    last = 0,
    sum = 0;
  for (const [t, value] of shifts) {
    if (!sum || t - last >= 1000 || t - start >= 5000) {
      start = t;
      sum = 0;
    }
    sum += value;
    last = t;
    best = Math.max(best, sum);
  }
  return best;
}
export function q(values, p) {
  if (!values.length || !values.every(Number.isFinite))
    throw Error("Invalid samples");
  return [...values].sort((a, b) => a - b)[Math.ceil(p * values.length) - 1];
}
export function plan() {
  const rows = [];
  for (let round = 1; round <= 5; round++)
    for (let i = 0; i < 8; i++) {
      const n = (i + round - 1) % 8;
      const mode = n & 1 ? "live" : "demo",
        profile = n & 2 ? "burst" : "calm",
        width = n & 4 ? 360 : 1280;
      rows.push({
        round,
        mode,
        profile,
        width,
        key: `${round}-${mode}-${profile}-${width}`,
      });
    }
  return rows;
}
export function resume(text, identity) {
  if (!text.endsWith("\n")) throw Error("Partial checkpoint");
  const rows = text
    .slice(0, -1)
    .split("\n")
    .map((line) => JSON.parse(line));
  const matrix = plan();
  let index = 0;
  for (const row of rows) {
    if (row.identity !== identity) throw Error("Incompatible checkpoint");
    if (
      row.type === "batch" &&
      Number.isFinite(row.hzMs) &&
      Math.abs(row.hzMs - 1000 / 60) < 1
    )
      continue;
    if (!matrix[index] || row.key !== matrix[index].key)
      throw Error("Trial order");
    if (row.type === "failure") continue;
    const { mode, profile, width, round } = matrix[index];
    const count = mode === "demo" && profile === "burst" ? 2 : 4;
    if (
      row.type !== "trial" ||
      row.mode !== mode ||
      row.profile !== profile ||
      row.width !== width ||
      row.round !== round ||
      row.samples?.length !== count ||
      row.samples.some(
        (s) =>
          s.hidden ||
          s.errors.length ||
          (s.kind !== "switch" && !s.js.length) ||
          !Number.isFinite(s.p95),
      ) ||
      row.actions?.windows.length !== 12
    )
      throw Error("Invalid trial");
    index++;
  }
  return matrix.slice(index);
}
