/** @arquivo apps/web/src/lib/market/market-data.test.ts @resumo Testa seleção/fallback de provider sem depender de variáveis globais ou HTTP. @porque Uma falha externa deve degradar para mock de modo explícito e seguro. @modulo M7 Mercado e dashboard */
import { describe, expect, it, vi } from 'vitest';
import { createMarketSnapshotReader } from './market-data';
import type { MarketSnapshot } from './provider';

const mockSnapshot: MarketSnapshot = {
  quotes: [],
  observedAt: new Date('2026-12-04T00:00:00.000Z'),
  source: 'mock',
  isDelayed: true,
};

describe('createMarketSnapshotReader', () => {
  it('uses mock data when no public provider is configured', async () => {
    const fallback = { getSnapshot: vi.fn().mockResolvedValue(mockSnapshot) };
    const getSnapshot = createMarketSnapshotReader(undefined, fallback);
    await expect(getSnapshot()).resolves.toEqual(mockSnapshot);
    expect(fallback.getSnapshot).toHaveBeenCalledOnce();
  });

  it('marks the synthetic snapshot when a public provider fails', async () => {
    const publicProvider = {
      getSnapshot: vi.fn().mockRejectedValue(new Error('UPSTREAM_UNAVAILABLE')),
    };
    const fallback = { getSnapshot: vi.fn().mockResolvedValue(mockSnapshot) };
    const getSnapshot = createMarketSnapshotReader(publicProvider, fallback);
    await expect(getSnapshot({ forceRefresh: true })).resolves.toMatchObject({
      source: 'mock',
      isFallback: true,
    });
    expect(publicProvider.getSnapshot).toHaveBeenCalledWith({ forceRefresh: true });
  });
});
