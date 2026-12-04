/** @arquivo apps/web/src/lib/market/mock-provider.test.ts @resumo Testa o provider de mercado determinístico. @porque O dashboard precisa de cotações estáveis em testes e demos. @modulo M7 Mercado e dashboard */
import { describe, expect, it } from 'vitest';
import { mockMarketDataProvider } from './mock-provider';

describe('MockMarketDataProvider', () => {
  it('returns a delayed synthetic snapshot with stable quote ordering', async () => {
    const snapshot = await mockMarketDataProvider.getSnapshot();
    expect(snapshot).toMatchObject({ source: 'mock', isDelayed: true });
    expect(snapshot.observedAt).toBeInstanceOf(Date);
    expect(snapshot.observedAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect(snapshot.quotes.slice(0, 6).map((quote) => quote.symbol)).toEqual([
      'BTC',
      'ETH',
      'SOL',
      'XRP',
      'TOTAL3',
      'BTC.D',
    ]);
    expect(snapshot.quotes).toHaveLength(500);
  });

  it('exposes a controlled failure mode for the dashboard error boundary', async () => {
    const previous = process.env.MARKET_MOCK_FAIL;
    process.env.MARKET_MOCK_FAIL = 'true';
    try {
      await expect(mockMarketDataProvider.getSnapshot()).rejects.toThrow('MARKET_MOCK_UNAVAILABLE');
    } finally {
      process.env.MARKET_MOCK_FAIL = previous;
    }
  });
});
