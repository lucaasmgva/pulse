// Loaded only by the isolated test server, before Next wraps fetch.
const { appendFileSync } = require("node:fs");
const { threadId } = require("node:worker_threads");
const { strict: assert } = require("node:assert");

const file = process.env.PULSE_TEST_LEDGER;
if (!file) throw Error("Missing isolation ledger");
const record = (kind) =>
  appendFileSync(file, `${process.pid}:${threadId} ${kind}\n`);
const blocked = Error("External market transport blocked");
let checking = true;
function inspect(input, kind) {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (!/(^|\.)binance\.(vision|com)\.?$/i.test(url.hostname)) return;
  record(checking ? `control-${kind}` : kind);
  throw blocked;
}

const original = globalThis.fetch;
globalThis.fetch = (input, options) => {
  inspect(input, "REST");
  return original(input, options);
};
globalThis.WebSocket = new Proxy(globalThis.WebSocket, {
  construct(target, args, ctor) {
    inspect(args[0], "WS");
    return Reflect.construct(target, args, ctor);
  },
});

// Every preloaded process/thread must prove both hooks before serving requests.
assert.throws(
  () => fetch(new Request("https://data-api.binance.vision/api/v3/time")),
  (e) => e === blocked,
);
assert.throws(
  () => new WebSocket("wss://data-stream.binance.vision/stream"),
  (e) => e === blocked,
);
checking = false;
record("ready");
