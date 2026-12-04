/** @arquivo apps/web/src/app/dashboard/virtual-market-list.test.ts @resumo Testa filtros puros da lista virtualizada. @porque A URL deve produzir resultados previsíveis antes de montar DOM, scroll ou virtualização. @modulo M3 Dados ao vivo */
import { describe, expect, it } from 'vitest';
import { filterMarketQuotes } from './virtual-market-list';

const quotes = [
  { symbol: 'BTC', name: 'Bitcoin', kind: 'crypto' as const, priceUsd: 1, change24hPercent: 1 },
  {
    symbol: 'BTC.D',
    name: 'Dominância do Bitcoin',
    kind: 'index' as const,
    priceUsd: 1,
    change24hPercent: 1,
  },
  { symbol: 'ETH', name: 'Ethereum', kind: 'crypto' as const, priceUsd: 1, change24hPercent: 1 },
];

describe('filterMarketQuotes', () => {
  it('combines query, kind and watchlist filters deterministically', () => {
    expect(
      filterMarketQuotes({
        quotes,
        query: 'bitcoin',
        kind: 'crypto',
        watchedOnly: false,
        watchlistSymbols: [],
      }),
    ).toEqual([quotes[0]]);
    expect(
      filterMarketQuotes({
        quotes,
        query: '',
        kind: 'all',
        watchedOnly: true,
        watchlistSymbols: ['ETH'],
      }),
    ).toEqual([quotes[2]]);
  });
});
