// Serialized by Playwright before the application's scripts. Keep HTTP cache enabled.
export function observe({ live, burst }) {
  const now = () => performance.now();
  const probe = {
    frames: [],
    shifts: [],
    lcp: null,
    hidden: document.hidden,
    packets: 0,
    sockets: 0,
    errors: [],
  };
  window.entryProbe = probe;
  document.addEventListener("visibilitychange", () => {
    probe.hidden = true;
  });
  const original = window.fetch.bind(window);
  window.fetch = async (input, options) => {
    const url = new URL(
      input instanceof Request ? input.url : input,
      location.href,
    );
    if (url.origin === location.origin) return original(input, options);
    if (live && url.origin === "https://data-api.binance.vision") {
      if (url.pathname === "/api/v3/time")
        return Response.json({ serverTime: Date.now() });
      if (url.pathname === "/api/v3/klines") {
        const span = url.searchParams.get("interval") === "5m" ? 300000 : 60000;
        const count = Number(url.searchParams.get("limit"));
        const end = Math.floor(Date.now() / span) * span;
        return Response.json(
          Array.from({ length: count }, (_, i) => {
            const t = end - (count - 1 - i) * span;
            return [
              t,
              "97",
              "102",
              "96",
              String(98 + ((i + (span === 60000 ? 1 : 2)) % 4)),
              "1",
              t + span - 1,
              "99",
              1,
              "1",
              "99",
              "0",
            ];
          }),
        );
      }
    }
    probe.errors.push(url.pathname);
    throw Error("Unexpected external fetch");
  };
  // Same interface consumed by transport.ts. Never initiate a network socket.
  window.WebSocket = class {
    constructor(url) {
      if (
        !live ||
        !String(url).startsWith("wss://data-stream.binance.vision/")
      ) {
        probe.errors.push("Unexpected socket");
        throw Error("Unexpected socket");
      }
      probe.sockets++;
      let index = 0;
      const emit = () => {
        const E = Date.now();
        const data = Array.from({ length: burst ? 100 : 1 }, () => {
          const i = index++ % (burst ? 300 : 30);
          return {
            e: "24hrMiniTicker",
            E,
            s: i ? `LAB${i}USDT` : "BTCUSDT",
            c: String(98 + ((index + 42) % 5)),
            o: "98",
            h: "102",
            l: "95",
            v: "2",
            q: "199",
          };
        });
        this.reply({ stream: "!miniTicker@arr", data });
        probe.packets++;
      };
      const cycle = () => {
        emit();
        if (burst)
          for (let j = 1; j < 10; j++)
            this.pending.push(setTimeout(emit, j * 5));
      };
      this.pending = [
        setTimeout(() => {
          this.onopen?.(new Event("open"));
          cycle();
          this.timer = setInterval(cycle, burst ? 2000 : 200);
        }, 10),
      ];
    }
    reply(value) {
      this.onmessage?.(
        new MessageEvent("message", { data: JSON.stringify(value) }),
      );
    }
    send(raw) {
      const { method, id } = JSON.parse(raw);
      queueMicrotask(() =>
        this.reply({
          id,
          result: method === "LIST_SUBSCRIPTIONS" ? ["!miniTicker@arr"] : null,
        }),
      );
    }
    close() {
      clearInterval(this.timer);
      this.pending.forEach(clearTimeout);
    }
  };
  for (const type of ["largest-contentful-paint", "layout-shift"])
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (type === "largest-contentful-paint") probe.lcp = e.startTime;
        else if (!e.hadRecentInput) probe.shifts.push([e.startTime, e.value]);
      }
    }).observe({ type, buffered: true });
  const curve = () =>
    document
      .querySelector("figure path.recharts-line-curve")
      ?.getAttribute("d");
  const summary = () =>
    document.querySelector("[data-testid=summary]")?.textContent;
  let marks = {};
  const watch = new MutationObserver(() => {
    if (summary()?.startsWith("120 candles")) marks.data ??= now();
    if (document.querySelector('[aria-label="Candle history"] figure'))
      marks.mount ??= now();
    if (curve() && !marks.curve) {
      marks.curve = now();
      requestAnimationFrame(() => {
        marks.frame = now();
        watch.disconnect();
      });
    }
  });
  probe.reset = () => {
    marks = {};
    probe.marks = marks;
    watch.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["d"],
    });
  };
  probe.reset();
  function tick() {
    probe.frames.push(now());
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  probe.actions = async () => {
    const button = (text) =>
      Array.from(document.querySelectorAll("button")).find(
        (b) => b.textContent.trim() === text,
      );
    async function measure(label, ready) {
      const b = button(label);
      if (!b) throw Error(`Missing ${label}`);
      const start = now();
      b.click();
      do {
        await frame();
        if (now() - start > 5000) throw Error(`Timeout ${label}`);
      } while (!ready());
      return now() - start;
    }
    const start = now();
    await measure("Hide chart", () => !curve());
    const reopen = await measure("Show chart", curve);
    const windows = [];
    for (let i = 0; i < 12; i++) {
      const old = curve();
      windows.push(
        await measure(
          i % 2 ? "Full window" : "Last 24 candles",
          () =>
            summary()?.startsWith(i % 2 ? "120 candles" : "24 candles") &&
            curve() &&
            curve() !== old,
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const interval = await measure(
      "5m",
      () =>
        document
          .querySelector('[aria-label="Candle history"]')
          ?.textContent.includes("5m") &&
        summary()?.startsWith("120 candles") &&
        curve(),
    );
    return { start, reopen, windows, interval };
  };
}

export function snapshot() {
  const { frames, shifts, lcp, hidden, marks, packets, sockets, errors } =
    window.entryProbe;
  const js = performance
    .getEntriesByType("resource")
    .filter((r) => new URL(r.name).pathname.endsWith(".js"))
    .map((r) => ({
      file: new URL(r.name).pathname.split("/").at(-1),
      start: r.startTime,
      end: r.responseEnd,
      transfer: r.transferSize,
      decoded: r.decodedBodySize,
    }));
  return {
    frames,
    shifts,
    lcp,
    hidden,
    marks,
    packets,
    sockets,
    errors,
    js,
    ttfb: performance.getEntriesByType("navigation")[0].responseStart,
    fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
    at: performance.now(),
  };
}
