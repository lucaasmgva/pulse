import { useId } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  useActiveTooltipLabel,
  useIsTooltipActive,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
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
type Sample = { at: number; price: number | null };

function CandleFill({ data }: { data: Sample[] }) {
  const id = useId();
  const area = usePlotArea();
  const x = useXAxisScale();
  const y = useYAxisScale();
  if (!area || !x || !y) return null;

  // Close each run at the plot floor, never across a missing candle.
  const floor = area.y + area.height;
  let path = "";
  let drawing = false;
  for (const { at, price } of data) {
    const left = x(at);
    const top = price === null ? undefined : y(price);
    if (left === undefined || top === undefined) {
      if (drawing) path += `V${floor}Z`;
      drawing = false;
    } else {
      path += drawing ? `L${left},${top}` : `M${left},${floor}V${top}`;
      drawing = true;
    }
  }
  if (drawing) path += `V${floor}Z`;
  return (
    <g className="candle-fill" pointerEvents="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop />
          <stop offset="1" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path} fill={`url(#${id})`} />
    </g>
  );
}

function CandleHint({ rows }: { rows: Candle[] }) {
  const active = useIsTooltipActive();
  const label = useActiveTooltipLabel();
  const area = usePlotArea();
  const scale = useXAxisScale();
  const priceScale = useYAxisScale();
  if (!active || !area || label == null) return null;
  const candle = rows.find((row) => row.openMs === Number(label));
  const x = scale?.(label);
  if (!candle || x === undefined) return null;
  const y = priceScale?.(Number(candle.close));
  if (y === undefined) return null;
  const width = Math.min(area.width, 168);
  return (
    <g pointerEvents="none" className="text-(--asset)">
      <line
        x1={x}
        x2={x}
        y1={area.y}
        y2={area.y + area.height}
        stroke="currentColor"
        strokeDasharray="3 5"
      />
      <line
        x1={area.x}
        x2={area.x + area.width}
        y1={y}
        y2={y}
        stroke="currentColor"
        strokeDasharray="4 6"
        opacity={0.6}
      />
      <circle cx={x} cy={y} r={10} fill="currentColor" opacity={0.18} />
      <circle
        cx={x}
        cy={y}
        r={5}
        fill="currentColor"
        stroke="var(--color-card)"
        strokeWidth={2}
      />
      <foreignObject
        x={x < area.x + area.width / 2 ? area.x + area.width - width : area.x}
        y={y < area.y + area.height / 2 ? area.y + area.height - 104 : area.y}
        width={width}
        height={104}
      >
        <div className="candle-hint rounded-xl border border-(--asset) bg-card px-3 py-2 text-center text-xs text-muted-foreground shadow-sm wrap-anywhere">
          {time.format(candle.openMs)} UTC ·{" "}
          {candle.closed === null
            ? "Unconfirmed"
            : candle.closed
              ? "Closed"
              : "Open"}
          <p className="text-sm font-bold text-[color:var(--chart-label,var(--asset))]">
            {candle.close} USDT
          </p>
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
    const points: Sample[] = [];
    if (gapBefore(rows, i)) points.push({ at: row.openMs - 1, price: null });
    points.push({ at: row.openMs, price: Number(row.close) });
    return points;
  });
  return (
    <figure className="min-w-0 space-y-2 text-sm text-muted-foreground">
      <div aria-hidden="true" className="h-80 w-full text-xs @2xl:h-96">
        <LineChart
          responsive
          width="100%"
          height="100%"
          data={data}
          accessibilityLayer={false}
          margin={{ top: 14, right: 12, bottom: 4, left: 4 }}
        >
          <CartesianGrid
            vertical={false}
            strokeOpacity={0.65}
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
          <CandleFill data={data} />
          {/* Keep the line between the fill and hint in SVG paint order. */}
          <Line
            zIndex={0}
            type="linear"
            dataKey="price"
            stroke="var(--asset)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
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
