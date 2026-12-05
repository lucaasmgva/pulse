/** @arquivo apps/web/src/lib/portfolio/metrics.ts @resumo Calcula métricas determinísticas de posições. @modulo M9 Carteira e alertas */
export interface HoldingMetricInput {
  readonly symbol: string;
  readonly quantity: number;
  readonly averageCostUsd: number;
  readonly priceUsd: number;
}

export interface HoldingMetric extends HoldingMetricInput {
  readonly valueUsd: number;
  readonly costUsd: number;
  readonly profitLossUsd: number;
  readonly profitLossPercent: number;
  readonly allocationPercent: number;
}

export interface PortfolioMetrics {
  readonly positions: readonly HoldingMetric[];
  readonly valueUsd: number;
  readonly costUsd: number;
  readonly profitLossUsd: number;
  readonly profitLossPercent: number;
}

export function calculatePortfolioMetrics(inputs: readonly HoldingMetricInput[]): PortfolioMetrics {
  const raw = inputs.map((input) => {
    const valueUsd = input.quantity * input.priceUsd;
    const costUsd = input.quantity * input.averageCostUsd;
    const profitLossUsd = valueUsd - costUsd;
    return {
      ...input,
      valueUsd,
      costUsd,
      profitLossUsd,
      profitLossPercent: costUsd === 0 ? 0 : (profitLossUsd / costUsd) * 100,
    };
  });
  const valueUsd = raw.reduce((total, position) => total + position.valueUsd, 0);
  const costUsd = raw.reduce((total, position) => total + position.costUsd, 0);
  const profitLossUsd = valueUsd - costUsd;
  return {
    positions: raw.map((position) => ({
      ...position,
      allocationPercent: valueUsd === 0 ? 0 : (position.valueUsd / valueUsd) * 100,
    })),
    valueUsd,
    costUsd,
    profitLossUsd,
    profitLossPercent: costUsd === 0 ? 0 : (profitLossUsd / costUsd) * 100,
  };
}

export interface RebalanceSuggestion {
  readonly symbol: string;
  readonly currentPercent: number;
  readonly targetPercent: number;
  readonly deltaUsd: number;
}

export function equalWeightSuggestions(metrics: PortfolioMetrics): readonly RebalanceSuggestion[] {
  if (metrics.positions.length === 0) return [];
  const targetPercent = 100 / metrics.positions.length;
  return metrics.positions.map((position) => ({
    symbol: position.symbol,
    currentPercent: position.allocationPercent,
    targetPercent,
    deltaUsd: metrics.valueUsd * (targetPercent / 100) - position.valueUsd,
  }));
}
