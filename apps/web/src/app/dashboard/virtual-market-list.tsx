/**
 * @arquivo  apps/web/src/app/dashboard/virtual-market-list.tsx
 * @resumo   Filtra pela URL e virtualiza a lista extensa de cotações do mercado.
 * @porque   Renderizar 500 linhas reais é didático, mas não deve degradar INP; uma lista semântica evita as limitações de medida de uma tabela virtualizada.
 * @antes    Tabelas renderizavam todas as linhas e buscavam estado apenas localmente.
 * @agora    nuqs torna filtros compartilháveis e TanStack Virtual monta somente as linhas visíveis.
 * @modulo   M3 Dados ao vivo
 */
'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import Link from 'next/link';
import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useMemo, useRef } from 'react';
import { useLiveMarketStore } from '../../lib/market/live-store';
import type { MarketQuote } from '../../lib/market/provider';

const filters = {
  q: parseAsString.withDefault(''),
  kind: parseAsStringLiteral(['all', 'crypto', 'index'] as const).withDefault('all'),
  watched: parseAsBoolean.withDefault(false),
};
const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});
const compactCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
});

function priceForQuote(priceUsd: number, symbol: string): string {
  return symbol === 'BTC.D' ? `${priceUsd.toFixed(2)}%` : currency.format(priceUsd);
}

export function filterMarketQuotes(input: {
  readonly quotes: readonly MarketQuote[];
  readonly query: string;
  readonly kind: 'all' | 'crypto' | 'index';
  readonly watchedOnly: boolean;
  readonly watchlistSymbols: readonly string[];
}): readonly MarketQuote[] {
  const term = input.query.trim().toLocaleLowerCase('pt-BR');
  return input.quotes.filter((quote) => {
    const matchesText =
      !term || `${quote.symbol} ${quote.name}`.toLocaleLowerCase('pt-BR').includes(term);
    const matchesKind = input.kind === 'all' || quote.kind === input.kind;
    const matchesWatchlist = !input.watchedOnly || input.watchlistSymbols.includes(quote.symbol);
    return matchesText && matchesKind && matchesWatchlist;
  });
}

function Sparkline({
  values,
  positive,
}: {
  readonly values?: readonly number[];
  readonly positive: boolean;
}) {
  if (!values?.length) return <span>Série indisponível</span>;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const range = high - low || 1;
  const points = values
    .map(
      (value, index) =>
        `${(index / (values.length - 1)) * 100},${100 - ((value - low) / range) * 100}`,
    )
    .join(' ');
  return (
    <svg
      aria-label={`Sparkline de ${positive ? 'alta' : 'baixa'} em 24 horas`}
      className={positive ? 'sparkline positive' : 'sparkline negative'}
      role="img"
      viewBox="0 0 100 100"
    >
      <polyline
        fill="none"
        points={points}
        stroke="currentColor"
        strokeWidth="8"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function VirtualMarketList({
  quotes,
  watchlistSymbols,
}: {
  readonly quotes: readonly MarketQuote[];
  readonly watchlistSymbols: readonly string[];
}) {
  const [filter, setFilter] = useQueryStates(filters, { history: 'replace', shallow: true });
  const ticks = useLiveMarketStore((state) => state.ticks);
  const scrollElement = useRef<HTMLElement>(null);
  const rows = useMemo(
    () =>
      filterMarketQuotes({
        quotes,
        query: filter.q,
        kind: filter.kind,
        watchedOnly: filter.watched,
        watchlistSymbols,
      }),
    [filter, quotes, watchlistSymbols],
  );
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollElement.current,
    estimateSize: () => 66,
    overscan: 10,
  });
  return (
    <div className="market-list">
      <div className="market-filters">
        <label>
          Buscar ativo
          <input
            onChange={(event) => void setFilter({ q: event.target.value || null })}
            placeholder="BTC ou nome"
            type="search"
            value={filter.q}
          />
        </label>
        <label>
          Tipo
          <select
            onChange={(event) => void setFilter({ kind: event.target.value as typeof filter.kind })}
            value={filter.kind}
          >
            <option value="all">Todos</option>
            <option value="crypto">Cripto</option>
            <option value="index">Índices</option>
          </select>
        </label>
        <label className="market-watch-filter">
          <input
            checked={filter.watched}
            onChange={(event) => void setFilter({ watched: event.target.checked || null })}
            type="checkbox"
          />{' '}
          Somente watchlist
        </label>
        <p aria-live="polite">{rows.length} ativos encontrados</p>
      </div>
      <section
        aria-label="Lista de ativos de mercado"
        className="market-grid-wrap"
        ref={scrollElement}
      >
        <div aria-hidden="true" className="market-grid-header">
          <span>Ativo</span>
          <span>Preço</span>
          <span>24h</span>
          <span>Sparkline</span>
          <span>Capitalização</span>
          <span>Volume 24h</span>
        </div>
        <ul className="market-grid" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const quote = rows[virtualRow.index];
            if (!quote) return null;
            const priceUsd = ticks[quote.symbol]?.priceUsd ?? quote.priceUsd;
            const positive = quote.change24hPercent >= 0;
            const watched = watchlistSymbols.includes(quote.symbol);
            return (
              <li
                className="market-grid-row"
                data-watched={watched || undefined}
                key={quote.symbol}
                aria-label={`${quote.symbol}, ${quote.name}; preço ${priceForQuote(priceUsd, quote.symbol)}; variação de ${quote.change24hPercent.toFixed(2)} por cento em 24 horas${watched ? '; na watchlist' : ''}`}
                style={{ transform: `translateY(${virtualRow.start}px)` }}
              >
                <span>
                  <strong className="asset-symbol">
                    {quote.kind === 'crypto' ? (
                      <Link href={`/coins/${quote.symbol.toLowerCase()}`}>{quote.symbol}</Link>
                    ) : (
                      quote.symbol
                    )}
                  </strong>
                  <small className="asset-name">{quote.name}</small>
                  {watched ? <small className="watch-marker">Na watchlist</small> : null}
                </span>
                <span>{priceForQuote(priceUsd, quote.symbol)}</span>
                <span className={positive ? 'positive' : 'negative'}>
                  {positive ? '+' : ''}
                  {quote.change24hPercent.toFixed(2)}%
                </span>
                <span>
                  {quote.sparkline ? (
                    <Sparkline positive={positive} values={quote.sparkline} />
                  ) : (
                    <Sparkline positive={positive} />
                  )}
                </span>
                <span>{quote.marketCapUsd ? compactCurrency.format(quote.marketCapUsd) : '—'}</span>
                <span>{quote.volume24hUsd ? compactCurrency.format(quote.volume24hUsd) : '—'}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
