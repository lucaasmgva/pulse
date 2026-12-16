import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PriceCard, type PriceCardProps } from "./price-card";

const meta = { title: "Market/PriceCard", component: PriceCard } satisfies Meta<
  typeof PriceCard
>;
export default meta;
type Story = StoryObj<typeof meta>;
const demo = {
  mode: "Demo",
  source: "Story fixture",
  connection: "Connected",
} as const;
const quote = {
  base: "DEMO",
  quote: "USDT",
  open: 100,
  close: 104,
  ageSeconds: 1,
  samples: [99, 101, 100, 103, 101, 105, 104],
};
function story(args: PriceCardProps): Story {
  return { args };
}
export const Rising = story({ ...demo, state: "fresh", data: quote });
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
  state: "fresh",
  data: {
    ...quote,
    quote: "BTC",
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
