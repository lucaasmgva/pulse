import { ImageResponse } from "next/og";
import { pairFor } from "@/features/coin/candles";
export const alt = "Pulse simulated market detail";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default async function Image({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const pair = pairFor((await params).symbol);
  if (!pair) return new Response(null, { status: 404 });
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 90,
        width: "100%",
        height: "100%",
        background: "#10222c",
        color: "white",
        fontSize: 49,
      }}
    >
      <span style={{ color: "#75eed0" }}>Pulse · Demo</span>
      <span style={{ fontSize: 94, marginTop: 30 }}>
        {pair.baseAsset} / {pair.quoteAsset}
      </span>
      <span>Simulated prices and candle history</span>
    </div>,
    size,
  );
}
