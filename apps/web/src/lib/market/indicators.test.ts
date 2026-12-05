/**
 * @arquivo  apps/web/src/lib/market/indicators.test.ts
 * @resumo   Valida alinhamento e resultados dos indicadores do detalhe de moeda.
 * @porque   Um gráfico convincente não compensa matemática incorreta ou deslocada no tempo.
 * @modulo   M7 Mercado e visualização
 */
import { createDailyCandlesFixture } from '@pulse/fixtures';
import { describe, expect, it } from 'vitest';
import { calculateBollingerBands, calculateRsi, calculateSimpleMovingAverage } from './indicators';

const candles = createDailyCandlesFixture('BTC');

describe('market indicators', () => {
  it('calculates a 20-day moving average aligned to the twentieth candle', () => {
    const result = calculateSimpleMovingAverage(candles, 20);
    expect(result).toHaveLength(161);
    expect(result[0]?.time).toBe(candles[19]?.time);
    expect(result.at(-1)?.time).toBe(candles.at(-1)?.time);
  });

  it('calculates ordered Bollinger bands', () => {
    const result = calculateBollingerBands(candles);
    expect(result).toHaveLength(161);
    expect(
      result.every((point) => point.lower <= point.middle && point.middle <= point.upper),
    ).toBe(true);
  });

  it('keeps RSI within the conventional zero-to-one-hundred range', () => {
    const result = calculateRsi(candles);
    expect(result).toHaveLength(165);
    expect(result.every((point) => point.value >= 0 && point.value <= 100)).toBe(true);
  });
});
