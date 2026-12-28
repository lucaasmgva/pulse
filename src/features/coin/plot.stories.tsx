import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { type Candle, decode } from "./candles";
import { historyRows } from "./fixture";
import Plot from "./plot";

const meta = {
  title: "Detail/Plot",
  component: Plot,
  decorators: [
    (Story) => (
      <div
        data-tone="featured"
        className="@container rounded-xl bg-card p-4 tabular-nums"
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Plot>;
export default meta;
type Story = StoryObj<typeof meta>;
const symbol = "DEMO14USDT";
function demo(interval: "1m" | "5m", count: number) {
  return decode(
    symbol,
    interval,
    JSON.stringify(historyRows(symbol, interval, 42, 0, count)),
  ).map((row) => ({ ...row, closed: true }));
}
function story(rows: Candle[], candles = true): Story {
  return { args: { rows, live: false, candles } };
}
const rows = demo("1m", 24);
export const Line = story(rows, false);
export const Minute = story(rows);
export const FiveMinutes = story(demo("5m", 120));
export const Gap = story(rows.filter((_, i) => i < 8 || i > 12));
const constant = rows.map((row) => ({
  ...row,
  open: "100",
  high: "100",
  low: "100",
  close: "100.00",
}));
export const Flat = story(constant);
export const Single = story([{ ...rows[0], closed: null }]);
export const Tiny = story(
  rows.map((row, i) => ({
    ...row,
    low: "0.00000001",
    high: "0.00000004",
    open: "0.00000002",
    close: ["0.00000003", "0.00000002", "0.00000001"][i % 3],
    closed: i !== 23,
  })),
);
export const Empty = story([]);
