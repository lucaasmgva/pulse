import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { type Candle, gapBefore } from "./candles";

const time = new Intl.DateTimeFormat("en-US", {
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});
export default function Plot({
  rows,
  live,
}: {
  rows: Candle[];
  live: boolean;
}) {
  const data = rows.flatMap((row, i) => {
    const points: { at: number; price: number | null }[] = [];
    if (gapBefore(rows, i)) points.push({ at: row.openMs - 1, price: null });
    points.push({ at: row.openMs, price: Number(row.close) });
    return points;
  });
  return (
    <figure className="min-w-0 space-y-2 text-sm text-muted-foreground">
      <div aria-hidden="true" className="h-72 w-full rounded-lg bg-background">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            accessibilityLayer={false}
            margin={{ top: 12, right: 12 }}
          >
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              type="number"
              domain={["dataMin", "dataMax"]}
              dataKey="at"
              tickFormatter={(v) => time.format(v)}
              stroke="currentColor"
              minTickGap={28}
            />
            <YAxis
              domain={["auto", "auto"]}
              width="auto"
              stroke="currentColor"
            />
            <Line
              type="linear"
              dataKey="price"
              stroke="var(--color-primary)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption>
        {live ? "Binance" : "Simulated"} closing prices in USDT by candle
        opening time (UTC).
      </figcaption>
    </figure>
  );
}
