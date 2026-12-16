export function checkpoint(text) {
  if (!text.endsWith("\n")) throw Error("Incomplete checkpoint line");
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  if (!rows[0]?.browser) throw Error("Missing calibration");
  const seen = new Set();
  const expected = new Map();
  for (const row of rows) {
    if (row.browser || row.scenario === "calm") continue;
    const { round, scenario, variant } = row;
    const key = [round, scenario, variant].join(":");
    const signature = JSON.stringify([row.final, row.hits]);
    if (!expected.has(scenario)) expected.set(scenario, signature);
    if (
      seen.has(key) ||
      !Number.isInteger(round) ||
      round < 1 ||
      round > 5 ||
      !["proxy", "burst"].includes(scenario) ||
      !["item", "message", "frame", "broad", "granular"].includes(variant) ||
      row.policy !==
        (["broad", "granular"].includes(variant) ? "message" : variant) ||
      row.hidden !== false ||
      row.after !== 0 ||
      row.rejected !== 0 ||
      row.actions !== 15 ||
      row.delivered !== (scenario === "proxy" ? 3000 : 15000) ||
      row.accepted !== row.delivered ||
      row.n + row.noops + row.replaced !== row.accepted ||
      row.elapsed < 29700 ||
      row.elapsed > 30300 ||
      !row.commits ||
      row.final?.length !== 6 ||
      expected.get(scenario) !== signature
    )
      throw Error(`Invalid checkpoint: ${key}`);
    seen.add(key);
  }
  return rows;
}

// Keep the indicator outside the measured React root. Reuse the existing title slot.
export function progress({ label, phase, seconds }) {
  const main = document.querySelector("main");
  if (!main) throw Error("Missing progress slot");
  main.dataset.phase = label + phase;
  const end = performance.now() + seconds * 1000;
  function draw() {
    if (main.dataset.phase !== label + phase) return;
    const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
    main.textContent = `${label} | ${phase} ${seconds ? `${left}s` : ""}`;
    if (left > 0) setTimeout(draw, 1000);
  }
  draw();
}
