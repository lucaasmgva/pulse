import { type NextRequest, NextResponse } from "next/server";
import { interceptedTransport, liveEnabled } from "./features/feed/mode";

const binanceWs = "wss://data-stream.binance.vision";
const binanceRest = "https://data-api.binance.vision";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const live =
    liveEnabled(request.headers.get("host")) &&
    request.cookies.get("pulse-demo")?.value !== "1";
  const test = interceptedTransport(request.headers);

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
    dev
      ? "style-src 'self' 'unsafe-inline'"
      : "style-src 'self'; style-src-elem 'self'; style-src-attr 'none'",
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
// Unknown paths (including unknown API paths) can render HTML error pages.
export const config = {
  matcher: [
    "/((?!_next/static/|_next/image$|icon\\.svg$|api/(?:snapshot|klines)$).*)",
  ],
};
