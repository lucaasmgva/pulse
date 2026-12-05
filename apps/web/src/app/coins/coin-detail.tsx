/**
 * @arquivo  apps/web/src/app/coins/coin-detail.tsx
 * @resumo   Compõe o conteúdo compartilhado pela página direta e pelo modal interceptado.
 * @porque   Uma única árvore evita divergência entre URL compartilhável e navegação contextual do dashboard.
 * @modulo   M7 Mercado e visualização
 */
import { createDailyCandlesFixture, marketQuotesFixture } from '@pulse/fixtures';
import { notFound } from 'next/navigation';
import { CoinChartExplorer } from './coin-chart';

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 4,
});
const compactCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
});

export function getCoinDetail(symbol: string) {
  const normalizedSymbol = symbol.toUpperCase();
  const quote = marketQuotesFixture.find((candidate) => candidate.symbol === normalizedSymbol);
  const candles = createDailyCandlesFixture(normalizedSymbol);
  if (quote?.kind !== 'crypto' || candles.length === 0) notFound();
  return { quote, candles };
}

export function CoinDetail({ symbol }: { readonly symbol: string }) {
  const { quote, candles } = getCoinDetail(symbol);
  const positive = quote.change24hPercent >= 0;
  return (
    <article className="coin-detail">
      <header className="coin-hero">
        <div>
          <p className="eyebrow">F5 / Detalhe da moeda</p>
          <h1>
            {quote.name} <span className="mono">{quote.symbol}</span>
          </h1>
          <p>Dados sintéticos para visualização. Não é recomendação financeira.</p>
        </div>
        <div className="coin-price-block">
          <strong>{currency.format(quote.priceUsd)}</strong>
          <span className={positive ? 'positive' : 'negative'}>
            {positive ? '+' : ''}
            {quote.change24hPercent.toFixed(2)}% em 24h
          </span>
        </div>
      </header>
      <section aria-label="Resumo da moeda" className="coin-stat-grid">
        <article>
          <span className="coin-stat-label">Capitalização</span>
          <strong>{quote.marketCapUsd ? compactCurrency.format(quote.marketCapUsd) : '—'}</strong>
        </article>
        <article>
          <span className="coin-stat-label">Volume 24h</span>
          <strong>{quote.volume24hUsd ? compactCurrency.format(quote.volume24hUsd) : '—'}</strong>
        </article>
        <article>
          <span className="coin-stat-label">Último candle</span>
          <strong>{candles.at(-1)?.time}</strong>
        </article>
      </section>
      <CoinChartExplorer candles={candles} symbol={quote.symbol} />
    </article>
  );
}
