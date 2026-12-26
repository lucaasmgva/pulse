import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bootstrap, marketPair } from "@/features/feed/bootstrap";

type Props = { params: Promise<{ symbol: string }> };
async function name({ params }: Props) {
  const pair = await marketPair((await params).symbol);
  if (!(await bootstrap()).snapshot) return "Market unavailable";
  if (!pair) notFound();
  return `${pair.baseAsset} / ${pair.quoteAsset}`;
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const live = (await bootstrap()).live;
  const title = `${await name(props)} · Pulse ${live ? "Binance" : "Demo"}`;
  const description = live
    ? "Binance spot price and candle history in USDT."
    : "Simulated market history and streaming candle closes in USDT.";
  return { title, description, openGraph: { title, description } };
}
export default async function Coin(props: Props) {
  const label = await name(props);
  return (
    <header className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1">
      <Link
        tabIndex={0}
        href="/"
        className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-2"
      >
        ← All markets
      </Link>
      <p className="col-span-2 row-start-2 text-sm text-muted-foreground">
        {(await bootstrap()).live
          ? "Pulse · Binance Spot"
          : "Pulse · Demo · Simulated spot market"}
      </p>
      <h1 className="text-xl font-bold tracking-tight wrap-anywhere sm:text-2xl">
        {label}
      </h1>
    </header>
  );
}
