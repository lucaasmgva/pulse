import { memo, useEffect, useState } from "react";
import type { createLiveFeed } from "../feed/live-feed";
import { type BookReading, liveBook } from "./live";
import { OrderBookPanel } from "./panel";

export type WatchDepth = ReturnType<typeof createLiveFeed>["watchDepth"];

export default memo(function LivePanel({
  symbol,
  compact,
  watch,
}: {
  symbol: string;
  compact: boolean;
  watch: WatchDepth;
}) {
  const [reading, setReading] = useState<BookReading>({
    phase: "Loading",
    generation: 0,
  });
  useEffect(() => watch(symbol, setReading, liveBook), [symbol, watch]);
  return (
    <OrderBookPanel
      active={{ symbol, source: "binance", generation: reading.generation }}
      compact={compact}
      phase={reading.phase}
      book={reading.book}
      ageSeconds={reading.ageSeconds}
    />
  );
});
