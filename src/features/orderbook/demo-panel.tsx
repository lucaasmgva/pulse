import { useEffect, useState, useSyncExternalStore } from "react";
import type { Session } from "../market/screen";
import type { OrderBook } from "./decode";
import { demoBook } from "./demo";
import { cadenceMs } from "./model";
import { OrderBookPanel } from "./panel";

export default function DemoPanel({
  session,
  symbol,
  generation,
  paused,
  disconnected,
  compact,
}: {
  session: Session & { seed: number };
  symbol: string;
  generation: number;
  paused: boolean;
  disconnected?: boolean;
  compact: boolean;
}) {
  const second = useSyncExternalStore(session.subscribeAge, () =>
    Math.floor(session.elapsed() / cadenceMs),
  );
  const [book, setBook] = useState<OrderBook>();
  const covered = session.catalog.find(
    (pair) => pair.symbol === symbol && pair.status === "TRADING",
  );
  useEffect(() => {
    if (!covered || paused || disconnected || document.hidden) return;
    // Read one published quote per step, not every ticker update.
    const reference = session.view.select(symbol)(
      session.view.getState(),
    )?.close;
    if (!reference) return;
    setBook(
      demoBook(
        {
          symbol,
          generation,
          reference,
          seed: session.seed,
          elapsedMs: second * cadenceMs,
          receivedMs: session.elapsed(),
          paused,
          connected: true,
        },
        new Map([[symbol, covered]]),
      ) ?? undefined,
    );
  }, [session, symbol, generation, second, covered, paused, disconnected]);
  return (
    <OrderBookPanel
      active={{ source: "demo", symbol, generation }}
      compact={compact}
      phase={
        !covered
          ? "Unavailable"
          : disconnected
            ? "Disconnected"
            : paused
              ? "Delayed"
              : book
                ? "Current"
                : "Loading"
      }
      book={book}
      ageSeconds={book && (session.elapsed() - book.receivedMs) / 1000}
    />
  );
}
