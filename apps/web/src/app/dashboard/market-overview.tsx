/**
 * @arquivo  apps/web/src/app/dashboard/market-overview.tsx
 * @resumo   Renderiza resumo e tabela de um snapshot de mercado com aviso explícito de dado sintético.
 * @porque   O primeiro dashboard F3 deve ser útil sem sugerir preço em tempo real ou recomendação financeira.
 * @modulo   M7 Mercado e dashboard
 */
'use client';

import { PriceTile } from '@pulse/ui';
import { useEffect } from 'react';
import { type LiveMarketTick, useLiveMarketStore } from '../../lib/market/live-store';
import type { MarketSnapshot } from '../../lib/market/provider';
import { VirtualMarketList } from './virtual-market-list';

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

function priceForQuote(priceUsd: number, symbol: string): string {
  return symbol === 'BTC.D' ? `${priceUsd.toFixed(2)}%` : currency.format(priceUsd);
}

export function MarketOverview({
  snapshot,
  watchlistSymbols,
}: {
  readonly snapshot: MarketSnapshot;
  readonly watchlistSymbols: readonly string[];
}) {
  const ticks = useLiveMarketStore((state) => state.ticks);
  const connection = useLiveMarketStore((state) => state.connection);
  const receiveTick = useLiveMarketStore((state) => state.receiveTick);
  const setConnection = useLiveMarketStore((state) => state.setConnection);
  useEffect(() => {
    if (snapshot.source !== 'mock') {
      setConnection('disabled');
      return;
    }
    const gatewayUrl = process.env.NEXT_PUBLIC_WS_GATEWAY_URL ?? 'http://localhost:3001';
    const events = new EventSource(`${gatewayUrl}/events`);
    events.onopen = () => setConnection('live');
    events.onerror = () => setConnection('offline');
    events.addEventListener('market.tick', (event) => {
      try {
        const tick = JSON.parse((event as MessageEvent<string>).data) as unknown;
        if (
          typeof tick === 'object' &&
          tick !== null &&
          'symbol' in tick &&
          'priceUsd' in tick &&
          'emittedAt' in tick &&
          typeof tick.symbol === 'string' &&
          typeof tick.priceUsd === 'number' &&
          Number.isFinite(tick.priceUsd) &&
          typeof tick.emittedAt === 'string'
        )
          receiveTick(tick as LiveMarketTick);
      } catch {
        // ARMADILHA: payload inválido não pode quebrar a renderização de preços existente.
      }
    });
    return () => events.close();
  }, [receiveTick, setConnection, snapshot.source]);
  const featured = snapshot.quotes.filter((quote) => quote.kind === 'crypto').slice(0, 3);
  const dataDescription =
    snapshot.source === 'public-api'
      ? `Dados públicos de mercado${snapshot.cacheAgeSeconds ? ` · cache de ${snapshot.cacheAgeSeconds}s` : ''}`
      : snapshot.isFallback
        ? 'Dados públicos indisponíveis · snapshot sintético e atrasado'
        : 'Snapshot sintético e atrasado';
  return (
    <section aria-labelledby="market-title" className="market-overview">
      <div className="market-heading">
        <div>
          <p className="eyebrow">F3 / Visão de mercado</p>
          <h2 id="market-title">Radar de criptoativos</h2>
        </div>
        <p className="market-disclosure" role="status">
          {dataDescription} · referência: {snapshot.observedAt.toLocaleString('pt-BR')}
          {' · '}
          {connection === 'live'
            ? 'feed ao vivo conectado'
            : connection === 'offline'
              ? 'feed ao vivo indisponível'
              : connection === 'disabled'
                ? 'feed ao vivo mock desativado para dados públicos'
                : 'conectando feed ao vivo'}
        </p>
      </div>
      <div className="market-featured">
        {featured.map((quote) => (
          <PriceTile
            change={quote.change24hPercent}
            key={quote.symbol}
            price={priceForQuote(ticks[quote.symbol]?.priceUsd ?? quote.priceUsd, quote.symbol)}
            symbol={quote.symbol}
          />
        ))}
      </div>
      <VirtualMarketList quotes={snapshot.quotes} watchlistSymbols={watchlistSymbols} />
    </section>
  );
}
