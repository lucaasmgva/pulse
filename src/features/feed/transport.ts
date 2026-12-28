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
function slot() {
  return { desired: "", subscribed: "", version: 0, confirmedVersion: -1 };
}
type Slot = ReturnType<typeof slot>;
function active(target: Slot) {
  return target.version === target.confirmedVersion &&
    target.desired === target.subscribed
    ? target.subscribed
    : "";
}
type Command = {
  target?: Slot;
  version?: number;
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
  onDepth?: (message: Message) => void;
  onDepthFailure?: () => void;
};

export function createTransport(options: Options) {
  const { now } = options;
  let status: Status = "disconnected";
  let generation = 0,
    sequence = 0,
    failures = 0;
  let running = false,
    confirmed = false;
  const candle = slot(),
    depth = slot();
  const slots = [candle, depth];
  let cleanupAfter = 0,
    cleanupFailures = 0;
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
    for (const target of slots) target.subscribed = "";
    cleanupAfter = cleanupFailures = 0;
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
  function choose(target: Slot, stream: string) {
    if (stream === target.desired) return;
    target.desired = stream;
    target.version++;
    sync();
  }
  // A missing depth ACK leaves server ownership uncertain. Drain that stream
  // before reuse, without disconnecting healthy price and candle consumers.
  function failedCommand(rejected = false) {
    if (!command || command.target !== depth) return reconnect();
    const { method, stream, version } = command;
    clearTimeout(deadline);
    command = undefined;
    if (method === "SUBSCRIBE") {
      if (!rejected) depth.subscribed = stream;
      if (depth.version === version) {
        depth.desired = "";
        depth.version++;
        options.onDepthFailure?.();
      }
    } else {
      cleanupAfter =
        now() + Math.min(30000, 1000 * 2 ** Math.min(5, cleanupFailures++));
    }
    sync();
  }
  // One command in flight. A stale ACK changes wire ownership only.
  function sync() {
    if (!socket || status !== "connected" || command) return;
    clearTimeout(throttle);
    const ready = slots.filter((s) => s !== depth || now() >= cleanupAfter);
    const target = confirmed
      ? (ready.find((s) => s.subscribed && !active(s)) ??
        ready.find((s) => s.desired && !s.subscribed))
      : undefined;
    if (confirmed && !target) {
      if (depth.subscribed && cleanupAfter > now())
        throttle = setTimeout(sync, Math.ceil(cleanupAfter - now()));
      return;
    }
    const wait = nextSend - now();
    if (wait > 0) {
      throttle = setTimeout(sync, Math.ceil(wait));
      return;
    }
    const method = !confirmed
      ? "LIST_SUBSCRIPTIONS"
      : target?.subscribed
        ? "UNSUBSCRIBE"
        : "SUBSCRIBE";
    const stream = target ? target.subscribed || target.desired : prices;
    command = {
      id: ++sequence,
      method,
      stream,
      target,
      version: target?.version,
    };
    nextSend = now() + 400;
    deadline = setTimeout(() => failedCommand(), 5000);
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
    if ("id" in data && !("stream" in data)) {
      if (!command || data.id !== command.id) return;
      const { method, stream, target, version } = command;
      if (
        !("result" in data) ||
        "code" in data ||
        (target && data.result !== null)
      )
        return failedCommand("code" in data);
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
      } else if (target && version !== undefined) {
        target.subscribed = method === "SUBSCRIBE" ? stream : "";
        target.confirmedVersion = version;
        if (target === depth) cleanupAfter = cleanupFailures = 0;
        if (active(target)) options.onActive(stream, generation);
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
    if (!confirmed || !data.stream) return;
    const deliver =
      data.stream === prices || data.stream === active(candle)
        ? options.onMessage
        : data.stream === active(depth)
          ? options.onDepth
          : undefined;
    deliver?.({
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
      choose(
        candle,
        symbol === undefined ? "" : `${symbol.toLowerCase()}@kline_${interval}`,
      );
    },
    depth(symbol?: string) {
      if (
        symbol !== undefined &&
        options.catalog.get(symbol)?.status !== "TRADING"
      )
        throw new RangeError("Invalid depth symbol");
      choose(
        depth,
        symbol === undefined ? "" : `${symbol.toLowerCase()}@depth10`,
      );
    },
    state: () => ({
      status,
      generation,
      confirmed,
      lastMessageMs,
      candle: active(candle),
      depth: active(depth),
    }),
  };
}
