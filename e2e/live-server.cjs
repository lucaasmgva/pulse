// Test process only: intercept the Next server's public REST calls before startup.
const original = global.fetch;
const { AsyncLocalStorage } = require("node:async_hooks");
const cases = new AsyncLocalStorage();
const depthFixture = process.argv.includes("--depth");
const productionFixture = process.argv.includes("--production");
let requests = 0;
global.fetch = async (url, options) => {
  const target = String(url);
  if (!target.includes("binance.vision")) return original(url, options);
  requests++;
  const path = new URL(target);
  const scenario = cases.getStore();
  const assets =
    scenario === "bench-calm" || scenario === "bench-burst"
      ? Array.from({ length: scenario === "bench-burst" ? 300 : 30 }, (_, i) =>
          i ? `LAB${i}` : "BTC",
        )
      : scenario === "search"
        ? ["BNSOL", "SOL"]
        : scenario === "seven"
          ? ["DOT", "ETH", "SOL", "ADA", "XRP", "BNB", "BTC"]
          : scenario === "six"
            ? ["BTC", "ETH", "SOL", "ADA", "XRP", "BNB"]
            : ["BTC"];
  if (scenario === "network") throw Error("offline");
  if (scenario === "timeout")
    return new Promise((_, reject) =>
      options.signal.addEventListener("abort", () => reject(Error("timeout")), {
        once: true,
      }),
    );
  if (path.searchParams.get("symbolStatus") !== "TRADING")
    return new Response(null, { status: 400 });
  if (
    path.pathname.endsWith("/exchangeInfo") &&
    path.searchParams.get("showPermissionSets") === "false"
  )
    return Response.json(
      scenario === "missing"
        ? {}
        : {
            symbols: assets.map((baseAsset) => ({
              symbol: `${baseAsset}USDT`,
              baseAsset,
              quoteAsset: "USDT",
              status: "TRADING",
            })),
          },
    );
  if (
    path.pathname.endsWith("/ticker/24hr") &&
    path.searchParams.get("type") === "MINI"
  )
    return Response.json(
      assets.map((base) => ({
        symbol: `${base}USDT`,
        lastPrice: scenario === "malformed" ? "NaN" : "99",
        openPrice: "98",
        highPrice: "102",
        lowPrice: "95",
        volume: "2",
        quoteVolume: "199",
        openTime: 1,
        closeTime: 86400001,
      })),
    );
  throw Error("Unexpected Binance request");
};
const http = require("node:http");
const create = http.createServer;
http.createServer = function (...args) {
  const server = create.apply(this, args);
  const emit = server.emit;
  server.emit = function (event, ...values) {
    if (event !== "request") return emit.call(this, event, ...values);
    if (depthFixture && values[0].url === "/fixture-count") {
      values[1].end(String(requests));
      return true;
    }
    return cases.run(values[0].headers["x-live-case"], () =>
      emit.call(this, event, ...values),
    );
  };
  return server;
};
process.argv = [
  process.execPath,
  "next",
  "start",
  "-H",
  "127.0.0.1",
  "-p",
  productionFixture
    ? depthFixture
      ? "31738"
      : "31739"
    : depthFixture
      ? "31737"
      : "31726",
];
require("next/dist/bin/next");
