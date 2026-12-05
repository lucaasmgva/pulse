import { describe, expect, it } from 'vitest';
import { calculatePortfolioMetrics, equalWeightSuggestions } from './metrics';

describe('portfolio metrics', () => {
  it('calcula valor, custo, P/L e alocação sem arredondamento destrutivo', () => {
    const metrics = calculatePortfolioMetrics([
      { symbol: 'BTC', quantity: 1, averageCostUsd: 50_000, priceUsd: 100_000 },
      { symbol: 'ETH', quantity: 10, averageCostUsd: 4_000, priceUsd: 2_000 },
    ]);
    expect(metrics).toMatchObject({ valueUsd: 120_000, costUsd: 90_000, profitLossUsd: 30_000 });
    expect(metrics.profitLossPercent).toBeCloseTo(33.3333, 3);
    expect(metrics.positions[0]?.allocationPercent).toBeCloseTo(83.3333, 3);
    expect(equalWeightSuggestions(metrics)).toEqual([
      expect.objectContaining({ symbol: 'BTC', targetPercent: 50, deltaUsd: -40_000 }),
      expect.objectContaining({ symbol: 'ETH', targetPercent: 50, deltaUsd: 40_000 }),
    ]);
  });
});
