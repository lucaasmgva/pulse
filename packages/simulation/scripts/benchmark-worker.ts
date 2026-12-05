/**
 * @arquivo  packages/simulation/scripts/benchmark-worker.ts
 * @resumo   Executa a carga de aceite em uma thread separada e devolve a duração do cálculo.
 * @porque   O benchmark precisa provar trabalho fora da thread principal, não apenas chamar a função diretamente.
 * @modulo   M9 Máquina do Tempo
 */
import { parentPort } from 'node:worker_threads';
import { createSimulationMarketFixture } from '@pulse/fixtures';
import { simulatePortfolio } from '../src/engine.js';

if (!parentPort) throw new Error('Benchmark worker iniciado sem parentPort.');
const fixture = createSimulationMarketFixture('2017-01-01', '2026-12-04');
const symbols = Object.keys(fixture.pricesUsdBySymbol);
const input = {
  allocations: symbols.map((symbol) => ({ symbol, weightPercent: 100 / symbols.length })),
  initialValueBrl: 100_000,
  startDate: '2017-01-01',
  endDate: '2026-12-04',
  pricesUsdBySymbol: fixture.pricesUsdBySymbol,
  usdToBrl: fixture.usdToBrl,
  rebalancePolicy: 'monthly' as const,
  feePercent: 0.1,
};

for (let warmup = 0; warmup < 3; warmup += 1) simulatePortfolio(input);
const durations = Array.from({ length: 10 }, () => {
  const start = performance.now();
  const result = simulatePortfolio(input);
  if (result.series.length < 3_600)
    throw new Error('Benchmark não cobriu aproximadamente dez anos.');
  return performance.now() - start;
}).sort((left, right) => left - right);
parentPort.postMessage({
  symbols: symbols.length,
  days: fixture.usdToBrl.length,
  medianCalculationMs: durations[Math.floor(durations.length / 2)] ?? Number.POSITIVE_INFINITY,
  maxCalculationMs: Math.max(...durations),
});
