/**
 * @arquivo  apps/web/src/lib/market/provider.ts
 * @resumo   Define o contrato agnóstico para snapshots de mercado do Pulse.
 * @porque   O dashboard não deve conhecer se a cotação veio de fixture, cache ou API externa.
 * @modulo   M7 Mercado e dashboard
 */
export type MarketAssetKind = 'crypto' | 'index' | 'commodity';

export interface MarketQuote {
  readonly symbol: string;
  readonly name: string;
  readonly kind: MarketAssetKind;
  readonly priceUsd: number;
  readonly change24hPercent: number;
  readonly marketCapUsd?: number;
  readonly volume24hUsd?: number;
  readonly sparkline?: readonly number[];
}

export interface MarketSnapshot {
  readonly quotes: readonly MarketQuote[];
  readonly observedAt: Date;
  readonly source: 'mock' | 'public-api';
  readonly isDelayed: boolean;
  readonly cacheAgeSeconds?: number;
  readonly isFallback?: boolean;
}

export interface MarketDataProvider {
  getSnapshot(options?: { readonly forceRefresh?: boolean }): Promise<MarketSnapshot>;
}
