export const limit = 60;
export function sessionLabel(length: number, unavailable: boolean) {
  const count = Math.min(length, limit);
  const label =
    count === 0
      ? "Waiting for samples"
      : `${count} session sample${count === 1 ? "" : "s"}`;
  return unavailable ? `History unavailable · ${label}` : label;
}
const integer = new Intl.NumberFormat("en-US");
// Validated unsigned decimals: never round the fraction through a float.
export function displayDecimal(value: string, minimum = 0) {
  const [whole, fraction = ""] = value.split(".");
  const digits = fraction.replace(/0+$/, "").padEnd(minimum, "0");
  const grouped = integer.format(BigInt(whole));
  return digits ? `${grouped}.${digits}` : grouped;
}
const price = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
});
const small = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 5 });
const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  signDisplay: "exceptZero",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export function formatPrice(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "Unavailable";
  return (value < 0.001 ? small : price).format(value);
}
export function change(open: number, close: number) {
  const ratio = (close - open) / open;
  if (open <= 0 || close <= 0 || !Number.isFinite(ratio)) return null;
  const direction = ratio > 0 ? "up" : ratio < 0 ? "down" : "flat";
  const label =
    ratio !== 0 && Math.abs(ratio) < 0.00005
      ? `${ratio > 0 ? "+" : "−"}<0.01%`
      : percent.format(ratio);
  return { direction, label } as const;
}
export function append(samples: readonly number[], value: number) {
  if (!Number.isFinite(value) || value <= 0) return samples;
  return Object.freeze([...samples.slice(1 - limit), value]);
}
export function geometry(input: readonly number[]) {
  const samples = input.slice(-limit);
  if (samples.length < 2 || samples.some((n) => !Number.isFinite(n) || n <= 0))
    return null;
  const low = Math.min(...samples),
    high = Math.max(...samples);
  const first = samples[0],
    last = samples[samples.length - 1];
  function position(index: number) {
    const value = samples[index];
    const x = 4 + (312 * index) / (samples.length - 1);
    const y = low === high ? 40 : 74 - 68 * ((value - low) / (high - low));
    return { x, y, value };
  }
  const points = samples
    .map((_, index) => {
      const { x, y } = position(index);
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  return {
    points,
    position,
    nearest: (fraction: number) =>
      Math.round(
        Math.max(0, Math.min(1, (fraction * 320 - 4) / 312)) *
          (samples.length - 1),
      ),
    low,
    high,
    first,
    last,
    trend: last > first ? "Up" : last < first ? "Down" : "Flat",
    count: samples.length,
  };
}
