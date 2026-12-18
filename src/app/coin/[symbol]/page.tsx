import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pairFor } from "@/features/coin/candles";

type Props = { params: Promise<{ symbol: string }> };
async function name({ params }: Props) {
  const pair = pairFor((await params).symbol);
  if (!pair) notFound();
  return `${pair.baseAsset} / ${pair.quoteAsset}`;
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const title = `${await name(props)} · Pulse Demo`;
  const description =
    "Simulated market history and streaming candle closes in USDT.";
  return { title, description, openGraph: { title, description } };
}
export default async function Coin(props: Props) {
  const label = await name(props);
  return (
    <header className="space-y-3">
      <Link
        tabIndex={0}
        href="/"
        className="text-primary underline focus-visible:outline-2"
      >
        ← All markets
      </Link>
      <p className="text-sm text-muted-foreground">
        Pulse · Demo · Simulated spot market
      </p>
      <h1 className="text-4xl font-semibold tracking-tight">{label}</h1>
      {/* Skeleton reserves layout space until client hydration replaces it */}
      <div aria-hidden="true" className="space-y-6">
        <div className="min-h-96 animate-pulse rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="h-8 w-48 rounded bg-muted-foreground/10" />
          <div className="mt-4 h-6 w-32 rounded bg-muted-foreground/10" />
          <div className="mt-6 h-48 w-full rounded bg-muted-foreground/10" />
        </div>
        <div className="min-h-40 animate-pulse rounded-xl border border-border bg-card p-4" />
        <div className="min-h-64 animate-pulse rounded-xl border border-border bg-card p-4" />
        <div className="min-h-48 animate-pulse rounded-xl border border-border bg-card p-4" />
      </div>
    </header>
  );
}
