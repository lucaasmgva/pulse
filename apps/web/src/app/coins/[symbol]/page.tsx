/**
 * @arquivo  apps/web/src/app/coins/[symbol]/page.tsx
 * @resumo   Publica o detalhe de moeda como página direta com ISR.
 * @porque   URLs compartilháveis não devem depender do estado do dashboard nem de autenticação para exibir dados públicos.
 * @modulo   M2 React 19 e caching
 */
import { marketQuotesFixture } from '@pulse/fixtures';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CoinDetail, getCoinDetail } from '../coin-detail';

export const revalidate = 3_600;

export function generateStaticParams() {
  return marketQuotesFixture
    .filter((quote) => quote.kind === 'crypto')
    .slice(0, 4)
    .map((quote) => ({ symbol: quote.symbol.toLowerCase() }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ symbol: string }>;
}): Promise<Metadata> {
  const { symbol } = await params;
  const { quote } = getCoinDetail(symbol);
  return {
    title: `${quote.name} (${quote.symbol}) | Pulse`,
    description: `Candles e indicadores sintéticos de ${quote.name}. Não é recomendação financeira.`,
  };
}

export default async function CoinPage({
  params,
}: {
  readonly params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  return (
    <main className="coin-page">
      <nav aria-label="Breadcrumb">
        <Link href="/dashboard">Dashboard</Link>
        <span aria-hidden="true"> / </span>
        <span>{symbol.toUpperCase()}</span>
      </nav>
      <CoinDetail symbol={symbol} />
    </main>
  );
}
