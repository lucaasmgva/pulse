/** @arquivo apps/web/src/lib/market/market-data.ts @resumo Seleciona provider público opcional e faz fallback seguro para fixtures. @porque O dashboard deve permanecer disponível mesmo sem chave, quota ou conectividade de terceiros. @modulo M7 Mercado e dashboard */
import { CoinGeckoMarketDataProvider } from './coingecko-provider';
import { mockMarketDataProvider } from './mock-provider';
import type { MarketSnapshot } from './provider';

const configuredPublicProvider =
  process.env.MARKET_PROVIDER === 'coingecko' && process.env.COINGECKO_DEMO_API_KEY
    ? new CoinGeckoMarketDataProvider(process.env.COINGECKO_DEMO_API_KEY)
    : undefined;

interface SnapshotProvider {
  getSnapshot(options?: { readonly forceRefresh?: boolean }): Promise<MarketSnapshot>;
}

export function createMarketSnapshotReader(
  publicProvider: SnapshotProvider | undefined = configuredPublicProvider,
  fallbackProvider: SnapshotProvider = mockMarketDataProvider,
) {
  return async function getSnapshot({ forceRefresh = false } = {}): Promise<MarketSnapshot> {
    if (!publicProvider) return fallbackProvider.getSnapshot();
    try {
      return await publicProvider.getSnapshot({ forceRefresh });
    } catch {
      return { ...(await fallbackProvider.getSnapshot()), isFallback: true };
    }
  };
}

export const getMarketSnapshot = createMarketSnapshotReader();
