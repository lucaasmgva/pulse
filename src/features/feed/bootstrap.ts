import { cookies, headers } from "next/headers";
import { cache } from "react";
import { pairFor } from "../coin/candles";
import { readDashboard } from "./dashboard-server";
import { depthEnabled, interceptedTransport, liveEnabled } from "./mode";

export const bootstrap = cache(async () => {
  const h = await headers();
  const intercepted = interceptedTransport(h);
  const available = !intercepted && liveEnabled(h.get("host"));
  const live = available && (await cookies()).get("pulse-demo")?.value !== "1";
  const snapshot = live
    ? await readDashboard(
        "calm",
        false,
        AbortSignal.timeout(5000),
        fetch,
        "USDT",
      ).catch(() => null)
    : await readDashboard("calm", false, AbortSignal.timeout(2500));
  return {
    snapshot,
    intercepted,
    available,
    live,
    depth: live && depthEnabled(h.get("host")),
  };
});

export async function marketPair(symbol: string) {
  const { live, snapshot } = await bootstrap();
  return live
    ? snapshot?.catalog.find((p) => p.symbol === symbol)
    : pairFor(symbol);
}
