import {
  CartesianGrid,
  Line,
  LineChart,
  useActiveTooltipLabel,
  useIsTooltipActive,
  usePlotArea,
  useXAxisScale,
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
function CandleHint({ rows }: { rows: Candle[] }) {
  const active = useIsTooltipActive();
  const label = useActiveTooltipLabel();
  const area = usePlotArea();
  const scale = useXAxisScale();
  if (!active || !area || label == null) return null;
  const candle = rows.find((row) => row.openMs === Number(label));
  const x = scale?.(label);
  if (!candle || x === undefined) return null;
  const width = Math.min(area.width, 168);
  return (
    <g pointerEvents="none">
      <line
        x1={x}
        x2={x}
        y1={area.y}
        y2={area.y + area.height}
        stroke="var(--color-primary)"
      />
      <foreignObject
        x={x < area.x + area.width / 2 ? area.x + area.width - width : area.x}
        y={area.y}
        width={width}
        height={104}
      >
        <div className="candle-hint rounded-lg bg-primary px-3 py-2 text-xs text-primary-foreground shadow-sm wrap-anywhere">
          {time.format(candle.openMs)} UTC ·{" "}
          {candle.closed === null
            ? "Unconfirmed"
            : candle.closed
              ? "Closed"
              : "Open"}
          <p className="font-semibold">{candle.close} USDT</p>
        </div>
      </foreignObject>
    </g>
  );
}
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
      <div
        aria-hidden="true"
        className="h-80 w-full rounded-lg bg-background @2xl:h-96"
      >
        <LineChart
          responsive
          width="100%"
          height="100%"
          data={data}
          accessibilityLayer={false}
          margin={{ top: 12, right: 12 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--color-border)"
            strokeDasharray="4 6"
          />
          <XAxis
            type="number"
            domain={["dataMin", "dataMax"]}
            dataKey="at"
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => time.format(v)}
            stroke="currentColor"
            minTickGap={28}
          />
          <YAxis
            domain={["auto", "auto"]}
            width="auto"
            stroke="currentColor"
            axisLine={false}
            tickLine={false}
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
          <CandleHint rows={rows} />
        </LineChart>
      </div>
      <figcaption>
        {live ? "Binance" : "Simulated"} closing prices in USDT by candle
        opening time (UTC).
      </figcaption>
    </figure>
  );
}
