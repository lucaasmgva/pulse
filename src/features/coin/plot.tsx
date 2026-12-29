import { useId } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
  XAxis,
  YAxis,
} from "recharts";
import { comparePrice } from "../feed/contracts";
import { ChartCursor, ChartHint } from "../market/chart-cursor";
import { displayDecimal } from "../market/series";
import { candleDomains, candleShape, candleTick } from "./candle-geometry";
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

function CandleLayer({ rows }: { rows: Candle[] }) {
  const x = useXAxisScale(),
    y = useYAxisScale();
  const area = usePlotArea();
  if (!area?.width || !area.height || !x || !y) return null;
  return (
    <g pointerEvents="none" className="ohlc-bars">
      {rows.map((row) => {
        const shape = candleShape(row, x, y);
        if (!shape) return null;
        const { center, width, top, bottom, high, low, direction } = shape;
        const color =
          direction > 0
            ? "var(--color-gain)"
            : direction < 0
              ? "var(--color-loss)"
              : "var(--color-foreground)";
        const stroke = Math.min(1.25, width * 0.38);
        // Split the wick so the hollow body stays clear, even on a grid line.
        return (
          <g key={row.openMs} stroke={color} strokeWidth={stroke}>
            <path d={`M${center},${high}V${top}M${center},${bottom}V${low}`} />
            {direction === 0 ? (
              <line
                x1={center - width / 2}
                x2={center + width / 2}
                y1={top}
                y2={top}
                strokeWidth={1.5}
              />
            ) : (
              <rect
                x={center - width / 2}
                y={top}
                width={width}
                height={bottom - top}
                fill={direction > 0 ? "none" : color}
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

function caption(candle: Candle) {
  const status =
    candle.closed === null ? "Unconfirmed" : candle.closed ? "Closed" : "Open";
  return `${time.format(candle.openMs)} UTC · ${status}`;
}

function inspection(row: Candle, candles: boolean) {
  if (!candles) return `${displayDecimal(row.close, 2)} USDT`;
  const change = comparePrice(row.close, row.open);
  const direction = change > 0 ? "Up" : change < 0 ? "Down" : "Flat";
  return [
    `${direction} · USDT`,
    `Open ${displayDecimal(row.open, 2)}`,
    `High ${displayDecimal(row.high, 2)}`,
    `Low ${displayDecimal(row.low, 2)}`,
    `Close ${displayDecimal(row.close, 2)}`,
  ].join("\n");
}

function CandleHint({ rows, candles }: { rows: Candle[]; candles: boolean }) {
  const area = usePlotArea();
  const x = useXAxisScale();
  const y = useYAxisScale();
  if (!area?.width || !area.height || !x || !y) return null;
  const nearest = (fraction: number) => {
    const target = area.x + area.width * fraction;
    let best = 0;
    let distance = Infinity;
    for (const [i, row] of rows.entries()) {
      const offset = Math.abs((x(row.openMs) ?? Infinity) - target);
      if (offset < distance) {
        best = i;
        distance = offset;
      }
    }
    return best;
  };
  return (
    <foreignObject
      x={area.x}
      y={area.y}
      width={area.width}
      height={area.height}
      overflow="visible"
    >
      <div className="relative h-full w-full">
        <ChartCursor
          label="Inspect candle prices"
          count={rows.length}
          openings={rows.map((row) => row.openMs)}
          nearest={nearest}
          describe={(i) =>
            `${caption(rows[i])}, ${inspection(rows[i], candles).replaceAll("\n", ", ")}`
          }
        >
          {(i) => {
            const candle = rows[i];
            const left = x(candle.openMs);
            const top = y(Number(candle.close));
            if (left === undefined || top === undefined) return null;
            return (
              <ChartHint
                left={(left - area.x) / area.width}
                top={(top - area.y) / area.height}
                caption={caption(candle)}
                price={inspection(candle, candles)}
              />
            );
          }}
        </ChartCursor>
      </div>
    </foreignObject>
  );
}
export default function Plot({
  rows,
  live,
  candles = false,
}: {
  rows: Candle[];
  live: boolean;
  candles?: boolean;
}) {
  if (!rows.length) return <p>No candle history available.</p>;
  const domains = candles ? candleDomains(rows) : null;
  const data = rows.flatMap((row, i) => {
    const points: Sample[] = [];
    if (!candles && gapBefore(rows, i))
      points.push({ at: row.openMs - 1, price: null });
    points.push({ at: row.openMs, price: Number(row.close) });
    return points;
  });
  return (
    <figure className="min-w-0 space-y-2 text-sm text-muted-foreground">
      <div className="h-80 w-full text-xs @2xl:h-96">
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
            domain={domains?.x ?? ["dataMin", "dataMax"]}
            allowDataOverflow={candles}
            dataKey="at"
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => time.format(v)}
            stroke="currentColor"
            minTickGap={28}
          />
          <YAxis
            domain={domains?.y ?? ["auto", "auto"]}
            tickFormatter={domains ? candleTick(domains.y) : undefined}
            allowDataOverflow={candles}
            width="auto"
            stroke="currentColor"
            axisLine={false}
            tickLine={false}
          />
          {candles ? (
            <CandleLayer rows={rows} />
          ) : (
            <>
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
                activeDot={false}
                dot={false}
                isAnimationActive={false}
                connectNulls={false}
              />
            </>
          )}
          <CandleHint rows={rows} candles={candles} />
        </LineChart>
      </div>
      <figcaption>
        {live ? "Binance" : "Simulated"} {candles ? "OHLC" : "closing"} prices
        in USDT by candle opening time (UTC).
        {candles && " Hollow: up. Filled: down. Horizontal: unchanged."}
      </figcaption>
    </figure>
  );
}
