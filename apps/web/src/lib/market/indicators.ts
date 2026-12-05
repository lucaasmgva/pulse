/**
 * @arquivo  apps/web/src/lib/market/indicators.ts
 * @resumo   Calcula indicadores técnicos puros sobre candles diários.
 * @porque   Separar matemática do React torna RSI, média e Bollinger auditáveis e reutilizáveis.
 * @antes    Indicadores eram frequentemente calculados dentro do componente de gráfico.
 * @agora    Funções determinísticas podem ser testadas sem canvas, navegador ou estado global.
 * @modulo   M7 Mercado e visualização
 */
import type { DailyCandleFixture } from '@pulse/fixtures';

export interface IndicatorPoint {
  readonly time: string;
  readonly value: number;
}

export interface BollingerPoint {
  readonly time: string;
  readonly middle: number;
  readonly upper: number;
  readonly lower: number;
}

function round(value: number): number {
  return Number(value.toFixed(4));
}

export function calculateSimpleMovingAverage(
  candles: readonly DailyCandleFixture[],
  period = 20,
): readonly IndicatorPoint[] {
  if (period < 1) return [];
  return candles.flatMap((candle, index) => {
    if (index + 1 < period) return [];
    const window = candles.slice(index + 1 - period, index + 1);
    return [
      {
        time: candle.time,
        value: round(window.reduce((sum, item) => sum + item.close, 0) / period),
      },
    ];
  });
}

export function calculateBollingerBands(
  candles: readonly DailyCandleFixture[],
  period = 20,
  deviations = 2,
): readonly BollingerPoint[] {
  if (period < 1) return [];
  return candles.flatMap((candle, index) => {
    if (index + 1 < period) return [];
    const values = candles.slice(index + 1 - period, index + 1).map((item) => item.close);
    const middle = values.reduce((sum, value) => sum + value, 0) / period;
    const variance = values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / period;
    const standardDeviation = Math.sqrt(variance);
    return [
      {
        time: candle.time,
        middle: round(middle),
        upper: round(middle + deviations * standardDeviation),
        lower: round(middle - deviations * standardDeviation),
      },
    ];
  });
}

export function calculateRsi(
  candles: readonly DailyCandleFixture[],
  period = 14,
): readonly IndicatorPoint[] {
  if (period < 1 || candles.length <= period) return [];
  const changes = candles
    .slice(1)
    .map((candle, index) => candle.close - (candles[index]?.close ?? candle.close));
  let averageGain =
    changes.slice(0, period).reduce((sum, change) => sum + Math.max(change, 0), 0) / period;
  let averageLoss =
    changes.slice(0, period).reduce((sum, change) => sum + Math.max(-change, 0), 0) / period;
  const points: IndicatorPoint[] = [];
  for (let index = period; index < changes.length; index += 1) {
    if (index > period) {
      const change = changes[index] ?? 0;
      averageGain = (averageGain * (period - 1) + Math.max(change, 0)) / period;
      averageLoss = (averageLoss * (period - 1) + Math.max(-change, 0)) / period;
    }
    const value = averageLoss === 0 ? 100 : 100 - 100 / (1 + averageGain / averageLoss);
    const candle = candles[index + 1];
    if (candle) points.push({ time: candle.time, value: round(value) });
  }
  return points;
}
