import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { WatchlistProvider } from "./favorite";
import { PriceCard, type PriceCardProps } from "./price-card";

const meta = {
  title: "Market/PriceCard",
  component: PriceCard,
  parameters: { nextjs: { appDirectory: true } },
} satisfies Meta<typeof PriceCard>;
export default meta;
type Story = StoryObj<typeof meta>;
const demo = {
  mode: "Demo",
  source: "Story fixture",
  pair: { symbol: "DEMOUSDT", baseAsset: "DEMO", quoteAsset: "USDT" },
} as const;
const quote = {
  open: 100,
  close: 104,
  ageSeconds: 1,
  samples: [99, 101, 100, 103, 101, 105, 104],
};
function story({
  connection = "Connected",
  ...args
}: PriceCardProps & { connection?: string }): Story {
  return {
    args,
    decorators: [
      (Story) => (
        <WatchlistProvider source={args.mode === "Demo" ? "demo" : "binance"}>
          <p className="mb-4">Transport: {connection}</p>
          <Story />
        </WatchlistProvider>
      ),
    ],
  };
}
export const Rising = story({ ...demo, state: "fresh", data: quote });
export const InspectPrices = {
  ...Rising,
  play: ({ canvasElement }) =>
    canvasElement.querySelector<HTMLElement>('[role="slider"]')?.focus(),
} satisfies Story;
export const Featured = story({
  ...demo,
  highlighted: true,
  state: "fresh",
  data: quote,
});
export const DifferentWindows = story({
  ...demo,
  pair: { symbol: "ETHUSDT", baseAsset: "ETH", quoteAsset: "USDT" },
  mode: "Live",
  source: "Offline fixture",
  state: "fresh",
  data: {
    ...quote,
    history: { points: [110, 108, 109, 106, 104], unavailable: false },
  },
});
export const Falling = story({
  ...demo,
  state: "fresh",
  data: { ...quote, close: 96, samples: [100, 99, 102, 98, 100, 95, 96] },
});
export const Flat = story({
  ...demo,
  state: "fresh",
  data: { ...quote, close: 100, samples: [100, 100, 100] },
});
export const FirstObservation = story({
  ...demo,
  pair: { ...demo.pair, symbol: "DEMOBTC", quoteAsset: "BTC" },
  state: "fresh",
  data: {
    ...quote,
    open: 0.00000011,
    close: 0.00000012,
    samples: [0.00000012],
  },
});
export const Loading = story({
  ...demo,
  state: "loading",
  connection: "Connecting",
});
export const Empty = story({ ...demo, state: "empty" });
export const ErrorState = story({
  ...demo,
  state: "error",
  connection: "Disconnected",
});
export const QuietPair = story({
  ...demo,
  state: "quiet",
  data: { ...quote, ageSeconds: 37 },
});
export const Reconnecting = story({
  ...demo,
  state: "stale",
  connection: "Reconnecting",
  data: { ...quote, ageSeconds: 23 },
});
export const LiveUnavailable = story({
  pair: { symbol: "BTCUSDT", baseAsset: "BTC", quoteAsset: "USDT" },
  mode: "Live",
  source: "Offline preview",
  state: "empty",
  connection: "Disconnected",
});
export const UnverifiedAge = story({
  ...demo,
  state: "unknown",
  data: { ...quote, samples: [] },
});
export const LongPair = story({
  ...demo,
  pair: {
    symbol: "LONGDEMONSTRATIONPAIRUSDT",
    baseAsset: "LONGDEMONSTRATIONPAIR",
    quoteAsset: "USDT",
  },
  state: "fresh",
  data: {
    ...quote,
    open: 9876543210123,
    close: 9876543210123.75,
    samples: [9876543210123, 9876543210123.75],
  },
});
export const HistoryFallback = story({
  ...demo,
  mode: "Live",
  source: "Offline fixture",
  state: "quiet",
  data: {
    ...quote,
    ageSeconds: 43,
    history: {
      unavailable: true,
      recovery: {
        message: "Service unavailable",
        disabled: false,
        retry: () => {},
      },
    },
  },
});
export const RefreshFailed = story({
  ...demo,
  mode: "Live",
  source: "Offline fixture",
  state: "stale",
  connection: "Reconnecting",
  data: {
    ...quote,
    ageSeconds: 58,
    history: {
      points: quote.samples,
      unavailable: true,
      recovery: { message: "Requests paused", disabled: true, retry: () => {} },
    },
  },
});
