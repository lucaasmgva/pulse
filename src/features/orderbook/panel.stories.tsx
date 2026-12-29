import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useState } from "react";
import { readCatalog } from "../feed/contracts";
import { createDemo } from "../feed/demo";
import { decodeBook, depthStream } from "./decode";
import { demoBook } from "./demo";
import { cadenceMs, type Level } from "./model";
import { OrderBookPanel } from "./panel";

const active = { symbol: "DEMO14USDT", source: "demo", generation: 1 } as const;
const seed = 42;
const markets = readCatalog(
  createDemo({ profile: "calm", seed, durationMs: 1000, generation: 1 })
    .catalog,
);
if (!markets) throw Error("Invalid story catalog");
const catalog = markets;
function sample(elapsedMs: number) {
  const book = demoBook(
    {
      ...active,
      seed,
      reference: "113",
      elapsedMs,
      receivedMs: elapsedMs,
      paused: false,
      connected: true,
    },
    catalog,
  );
  if (!book) throw Error("Invalid demo book");
  return book;
}
function fixture(bids: Level[], asks: Level[]) {
  const book = decodeBook(
    {
      ...active,
      channel: { type: "stream" },
      receivedMs: 0,
      text: JSON.stringify({
        stream: depthStream(active.symbol),
        data: { lastUpdateId: 1, bids, asks },
      }),
    },
    active,
    catalog,
  );
  if (!book) throw Error("Invalid story levels");
  return book;
}
const meta = {
  title: "Detail/Order Book",
  component: OrderBookPanel,
  args: {
    active,
    phase: "Current",
    book: sample(0),
    ageSeconds: 0,
    compact: true,
  },
} satisfies Meta<typeof OrderBookPanel>;
export default meta;
type Story = StoryObj<typeof meta>;
export const TopTen: Story = {};
export const Vertical: Story = { args: { compact: false } };
export const PaddedPrices: Story = {
  args: {
    book: fixture(
      [["48542.39000000", "0.00022000"]],
      [["48542.40000000", "9.55806000"]],
    ),
  },
};
export const TinyPrices: Story = {
  args: {
    book: fixture(
      [["0.00000011", "12500.00000000"]],
      [["0.00000012", "9123.10000000"]],
    ),
  },
};
export const Few: Story = {
  args: {
    book: fixture(
      [
        ["100.00", "0.1"],
        ["99.99", "0.2"],
      ],
      [
        ["100.01", "0.4"],
        ["100.03", "0.1"],
      ],
    ),
  },
};
export const LongValues: Story = {
  args: {
    book: fixture(
      [
        ["100.000000000000000001", "0.00000000000000000001"],
        ["100.000000000000000000", "1.23456789123456789"],
      ],
      [["100.000000000000000002", "12345678901234567890.123456789"]],
    ),
  },
};
export const OneSide: Story = {
  args: { book: fixture([], [["113.01", "0.50"]]) },
};
export const Empty: Story = { args: { book: fixture([], []) } };
export const Loading: Story = { args: { phase: "Loading" } };
export const Delayed: Story = { args: { phase: "Delayed", ageSeconds: 8 } };
export const Disconnected: Story = {
  args: { phase: "Disconnected", ageSeconds: 42 },
};
export const Unavailable: Story = { args: { phase: "Unavailable" } };
export const PairChange: Story = {
  args: { active: { ...active, symbol: "DEMO2USDT" } },
};
function Replay() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const timer = setInterval(
      () => setElapsed((previous) => previous + cadenceMs),
      cadenceMs,
    );
    return () => clearInterval(timer);
  }, []);
  return (
    <OrderBookPanel
      active={active}
      phase="Current"
      book={sample(elapsed)}
      ageSeconds={0}
    />
  );
}
export const Updating: Story = { render: () => <Replay /> };
