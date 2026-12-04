/** @arquivo apps/web/src/lib/market/live-store.test.ts @resumo Testa a atualização atômica de ticks ao vivo. @porque O feed não pode sobrescrever símbolos não relacionados no dashboard. @modulo M3 Dados ao vivo */
import { afterEach, describe, expect, it } from 'vitest';
import { useLiveMarketStore } from './live-store';

afterEach(() => useLiveMarketStore.setState({ connection: 'connecting', ticks: {} }));

describe('live market store', () => {
  it('keeps the latest tick per symbol without replacing other symbols', () => {
    useLiveMarketStore
      .getState()
      .receiveTick({ symbol: 'BTC', priceUsd: 100, emittedAt: '2026-12-04T00:00:00.000Z' });
    useLiveMarketStore
      .getState()
      .receiveTick({ symbol: 'ETH', priceUsd: 4, emittedAt: '2026-12-04T00:00:01.000Z' });
    expect(useLiveMarketStore.getState().ticks).toMatchObject({
      BTC: { priceUsd: 100 },
      ETH: { priceUsd: 4 },
    });
  });
});
