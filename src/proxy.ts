import { type NextRequest, NextResponse } from "next/server";
import { localLive } from "./features/feed/mode";

const binanceWs = "wss://data-stream.binance.vision";
const binanceRest = "https://data-api.binance.vision";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const live =
    localLive(request.headers.get("host")) &&
    request.cookies.get("pulse-demo")?.value !== "1";
  const test = process.env.PULSE_E2E === "1";

  // connect-src: demo allows only self; live adds Binance endpoints; test adds loopback WS.
  const connect = [
    "'self'",
    ...(live ? [binanceWs, binanceRest] : []),
    ...(test ? ["ws://127.0.0.1:31725"] : []),
    ...(dev ? ["ws://localhost:*"] : []),
  ].join(" ");

  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data:`,
    `connect-src ${connect}`,
    `object-src 'none'`,
    `base-uri 'none'`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}
export const config = { matcher: ["/", "/coin/:symbol"] };
