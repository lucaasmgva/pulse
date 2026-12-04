/**
 * @arquivo  apps/web/src/lib/market/mock-provider.ts
 * @resumo   Entrega um snapshot de mercado sintético, estável e seguro para demonstração.
 * @porque   F3 começa independente de custo, disponibilidade e termos de uma API pública.
 * @modulo   M7 Mercado e dashboard
 */
import { fixtureMetadata, marketQuotesFixture } from '@pulse/fixtures';
import type { MarketDataProvider, MarketSnapshot } from './provider';

function configuredDelay(): number {
  const value = Number.parseInt(process.env.MARKET_MOCK_DELAY_MS ?? '0', 10);
  return Number.isFinite(value) ? Math.min(Math.max(value, 0), 10_000) : 0;
}

export class MockMarketDataProvider implements MarketDataProvider {
  async getSnapshot(_: { readonly forceRefresh?: boolean } = {}): Promise<MarketSnapshot> {
    const delay = configuredDelay();
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    if (process.env.MARKET_MOCK_FAIL === 'true') {
      throw new Error('MARKET_MOCK_UNAVAILABLE');
    }
    return {
      quotes: marketQuotesFixture,
      observedAt: new Date(),
      source: 'mock',
      isDelayed: true,
    };
  }
}

export const mockMarketDataProvider = new MockMarketDataProvider();
export { fixtureMetadata };
