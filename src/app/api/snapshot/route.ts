import {
  MarketError,
  marketText,
  readDashboard,
} from "../../../features/feed/dashboard-server";
import { liveEnabled } from "../../../features/feed/mode";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const profile = params.get("profile");
  if (
    liveEnabled(request.headers.get("host")) &&
    !/(?:^|;\s*)pulse-demo=1(?:;|$)/.test(request.headers.get("cookie") ?? "")
  ) {
    if (params.size !== 1 || profile !== "calm")
      return new Response(null, { status: 400 });
    const headers = { "Cache-Control": "private, no-store" };
    try {
      const text = await marketText(
        "prices",
        AbortSignal.any([request.signal, AbortSignal.timeout(2400)]),
        fetch,
      );
      if (!Array.isArray(JSON.parse(text))) throw Error("Invalid snapshot");
      // Zero cache residence; reconciliation adds the entire request time. Not a WS freshness signal.
      return Response.json({ source: "binance", ageMs: 0, text }, { headers });
    } catch (error) {
      const status =
        error instanceof MarketError && [429, 418, 451].includes(error.status)
          ? error.status
          : 503;
      return new Response(null, { headers, status });
    }
  }
  if (params.size !== 1 || (profile !== "calm" && profile !== "burst"))
    return new Response(null, { status: 400 });
  const snapshot = await readDashboard(
    profile,
    true,
    AbortSignal.any([request.signal, AbortSignal.timeout(2500)]),
  );
  return Response.json(
    { source: snapshot.source, ageMs: snapshot.ageMs, text: snapshot.text },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
