import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bootstrap, marketPair } from "@/features/feed/bootstrap";
import { Monogram } from "@/features/market/asset";

type Props = { params: Promise<{ symbol: string }> };
async function identity({ params }: Props) {
  const pair = await marketPair((await params).symbol);
  if (!(await bootstrap()).snapshot) return { label: "Market unavailable" };
  if (!pair) notFound();
  return {
    label: `${pair.baseAsset} / ${pair.quoteAsset}`,
    base: pair.baseAsset,
  };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const live = (await bootstrap()).live;
  const title = `${(await identity(props)).label} · Pulse ${live ? "Binance" : "Demo"}`;
  const description = live
    ? "Binance spot price and candle history in USDT."
    : "Simulated market history and streaming candle closes in USDT.";
  return { title, description, openGraph: { title, description } };
}
export default async function Coin(props: Props) {
  const { label, base } = await identity(props);
  return (
    <header className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2">
      <Link
        tabIndex={0}
        href="/"
        aria-label="All markets"
        className="inline-flex items-center rounded-xl bg-selection text-sm font-semibold text-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:pr-3"
      >
        <svg
          aria-hidden="true"
          className="size-12 p-2"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 12H4m7-7-7 7 7 7" />
        </svg>
        <span className="hidden sm:inline">All markets</span>
      </Link>
      <p className="col-span-2 row-start-2 text-center text-xs text-muted-foreground sm:text-left">
        {(await bootstrap()).live
          ? "Pulse · Binance Spot"
          : "Pulse · Demo · Simulated spot market"}
      </p>
      <h1 className="flex items-center justify-center gap-2 text-lg font-bold tracking-tight wrap-anywhere sm:justify-start sm:text-2xl">
        {base && <Monogram base={base} />}
        {label}
      </h1>
    </header>
  );
}
