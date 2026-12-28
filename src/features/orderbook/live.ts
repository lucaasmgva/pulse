import { type Catalog, comparePrice, type Message } from "../feed/contracts";
import { decodeBook, type OrderBook } from "./decode";
import { cadenceMs } from "./model";
import type { Phase } from "./presentation";

export type BookReading = {
  generation: number;
  phase: Phase;
  book?: OrderBook;
  ageSeconds?: number;
};

function sameLevels(a: OrderBook["bids"], b: OrderBook["bids"]) {
  return (
    a.length === b.length &&
    a.every(
      (level, i) =>
        comparePrice(level.price, b[i].price) === 0 &&
        comparePrice(level.quantity, b[i].quantity) === 0,
    )
  );
}

export function liveBook(
  symbol: string,
  catalog: Catalog,
  now: () => number,
  notify: (reading: BookReading) => void,
) {
  let reading: BookReading = { generation: 0, phase: "Loading" };
  let since: number | undefined;
  let lastId = -1;
  function publish(next: BookReading) {
    reading = next;
    notify(next);
  }
  function reset(generation: number, phase: Phase) {
    since = undefined;
    lastId = -1;
    publish({ generation, phase });
  }
  return {
    reset,
    confirmed(generation: number) {
      reset(generation, "Loading");
      since = now();
    },
    sample() {
      if (since === undefined) return;
      const elapsed = now() - since;
      const ageSeconds = reading.book && Math.floor(elapsed / 1000);
      const phase = elapsed >= 3 * cadenceMs ? "Delayed" : reading.phase;
      if (phase !== reading.phase || ageSeconds !== reading.ageSeconds)
        publish({ ...reading, phase, ageSeconds });
    },
    receive(message: Message) {
      if (since === undefined || message.receivedMs < since) return;
      const { generation, book } = reading;
      const next = decodeBook(
        message,
        { symbol, source: "binance", generation },
        catalog,
      );
      if (!next || next.lastUpdateId < lastId) return;
      const unchanged =
        book &&
        sameLevels(next.bids, book.bids) &&
        sameLevels(next.asks, book.asks);
      if (next.lastUpdateId === lastId && !unchanged) return;
      lastId = next.lastUpdateId;
      since = next.receivedMs;
      // An identical snapshot is proof of receipt, not a level change.
      if (unchanged && reading.phase === "Current" && reading.ageSeconds === 0)
        return;
      publish({
        generation,
        phase: "Current",
        book: unchanged ? book : next,
        ageSeconds: 0,
      });
    },
  };
}
