import type { Catalog, Message } from "./contracts";

export const prices = "!miniTicker@arr";
const endpoint = `wss://data-stream.binance.vision/stream?streams=${prices}`;
export type Socket = Pick<WebSocket, "send" | "close"> & {
  onopen: ((event: Event) => void) | null;
  onclose: ((event: CloseEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onmessage: ((event: MessageEvent) => void) | null;
};
type Status = "connecting" | "connected" | "reconnecting" | "disconnected";
type Command = {
  id: number;
  method: "LIST_SUBSCRIPTIONS" | "SUBSCRIBE" | "UNSUBSCRIBE";
  stream: string;
};
type Options = {
  catalog: Catalog;
  now: () => number;
  random?: () => number;
  dial?: (url: string) => Socket;
  onGap: () => void;
  onGeneration: (generation: number) => void;
  onActive: (stream: string, generation: number) => void;
  onMessage: (message: Message) => void;
};

export function createTransport(options: Options) {
  const { now } = options;
  let status: Status = "disconnected";
  let generation = 0,
    sequence = 0,
    failures = 0;
  let running = false,
    confirmed = false;
  let desired = "",
    subscribed = "";
  let lastMessageMs: number | undefined;
  let socket: Socket | undefined;
  let command: Command | undefined;
  let nextSend = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let rotation: ReturnType<typeof setTimeout> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let throttle: ReturnType<typeof setTimeout> | undefined;
  let stable: ReturnType<typeof setTimeout> | undefined;

  function release() {
    clearTimeout(retry);
    clearTimeout(rotation);
    clearTimeout(deadline);
    clearTimeout(throttle);
    clearTimeout(stable);
    command = undefined;
    confirmed = false;
    subscribed = "";
    const old = socket;
    socket = undefined;
    if (old) {
      old.onopen = null;
      old.onclose = null;
      old.onerror = null;
      old.onmessage = null;
      old.close();
    }
  }
  function reconnect() {
    if (!running || status === "reconnecting") return;
    release();
    status = "reconnecting";
    options.onGap();
    const cap = Math.min(30000, 2000 * 2 ** Math.min(failures++, 4));
    const delay = Math.floor(
      cap * (0.5 + 0.5 * (options.random ?? Math.random)()),
    );
    if (running) retry = setTimeout(connect, delay);
  }
  // A single outstanding command keeps rapid chart changes bounded.
  function sync() {
    if (!socket || status !== "connected" || command) return;
    if (confirmed && desired === subscribed) return;
    clearTimeout(throttle);
    const wait = nextSend - now();
    if (wait > 0) {
      throttle = setTimeout(sync, Math.ceil(wait));
      return;
    }
    const method = !confirmed
      ? "LIST_SUBSCRIPTIONS"
      : subscribed
        ? "UNSUBSCRIBE"
        : "SUBSCRIBE";
    const stream = !confirmed ? prices : subscribed || desired;
    command = { id: ++sequence, method, stream };
    nextSend = now() + 400;
    deadline = setTimeout(reconnect, 5000);
    try {
      socket.send(
        JSON.stringify({
          method,
          id: sequence,
          params: confirmed ? [stream] : undefined,
        }),
      );
    } catch {
      reconnect();
    }
  }
  function receive(text: unknown) {
    const receivedMs = now();
    lastMessageMs = receivedMs;
    if (typeof text !== "string") return;
    if (text.length > 4000000) {
      reconnect();
      return;
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return;
    }
    if (!data || typeof data !== "object") return;
    if ("id" in data) {
      if (!command || data.id !== command.id) return;
      const { method, stream } = command;
      if (!("result" in data) || "code" in data) {
        reconnect();
        return;
      }
      clearTimeout(deadline);
      command = undefined;
      if (method === "LIST_SUBSCRIPTIONS") {
        if (!Array.isArray(data.result) || !data.result.includes(prices)) {
          reconnect();
          return;
        }
        confirmed = true;
        stable = setTimeout(() => {
          failures = 0;
        }, 30000);
        options.onActive(prices, generation);
      } else {
        if (data.result !== null) {
          reconnect();
          return;
        }
        subscribed = method === "SUBSCRIBE" ? stream : "";
        if (subscribed && desired === subscribed)
          options.onActive(stream, generation);
      }
      sync();
      return;
    }
    if (!("stream" in data)) return;
    if (
      data.stream === "!serverShutdown" &&
      "data" in data &&
      data.data &&
      typeof data.data === "object" &&
      "e" in data.data &&
      data.data.e === "serverShutdown"
    ) {
      reconnect();
      return;
    }
    if (
      data.stream !== prices &&
      (!subscribed ||
        data.stream !== subscribed ||
        desired !== subscribed ||
        command?.method === "UNSUBSCRIBE")
    )
      return;
    options.onMessage({
      source: "binance",
      generation,
      receivedMs,
      text,
      channel: { type: "stream" },
    });
  }
  function connect() {
    if (!running || socket) return;
    status = "connecting";
    lastMessageMs = undefined;
    options.onGeneration(++generation);
    if (!running) return;
    try {
      socket = options.dial ? options.dial(endpoint) : new WebSocket(endpoint);
    } catch {
      reconnect();
      return;
    }
    const current = socket;
    deadline = setTimeout(reconnect, 10000);
    current.onopen = () => {
      if (current !== socket) return;
      clearTimeout(deadline);
      status = "connected";
      rotation = setTimeout(reconnect, 23 * 3600000 + 55 * 60000);
      sync();
    };
    current.onmessage = (event) => {
      if (current === socket && status === "connected") receive(event.data);
    };
    const failed = () => {
      if (current === socket) reconnect();
    };
    current.onclose = failed;
    current.onerror = failed;
  }
  function stop() {
    if (!running) return;
    running = false;
    release();
    status = "disconnected";
    options.onGap();
  }
  return {
    start() {
      if (!running) {
        running = true;
        status = "connecting";
        retry = setTimeout(connect, 0);
      }
      return stop;
    },
    stop,
    chart(symbol?: string, interval: "1m" | "5m" = "1m") {
      if (interval !== "1m" && interval !== "5m")
        throw new RangeError("Invalid candle interval");
      if (
        symbol !== undefined &&
        options.catalog.get(symbol)?.status !== "TRADING"
      )
        throw new RangeError("Invalid candle symbol");
      desired =
        symbol === undefined ? "" : `${symbol.toLowerCase()}@kline_${interval}`;
      sync();
    },
    state: () => ({
      status,
      generation,
      confirmed,
      lastMessageMs,
      candle:
        desired === subscribed && command?.method !== "UNSUBSCRIBE"
          ? subscribed
          : "",
    }),
  };
}
