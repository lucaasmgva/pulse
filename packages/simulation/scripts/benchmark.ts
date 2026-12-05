/**
 * @arquivo  packages/simulation/scripts/benchmark.ts
 * @resumo   Mede o contrato de 10 anos por 10 moedas com fixtures determinísticas.
 * @porque   O aceite de desempenho precisa ser reproduzível e falhar acima de 50 ms.
 * @modulo   M9 Máquina do Tempo
 */
import { Worker } from 'node:worker_threads';

interface BenchmarkResult {
  readonly symbols: number;
  readonly days: number;
  readonly medianCalculationMs: number;
  readonly maxCalculationMs: number;
}

const roundTripStart = performance.now();
const result = await new Promise<BenchmarkResult>((resolve, reject) => {
  const worker = new Worker(new URL('./benchmark-worker.js', import.meta.url));
  worker.once('message', (message: BenchmarkResult) => resolve(message));
  worker.once('error', reject);
  worker.once('exit', (code) => {
    if (code !== 0) reject(new Error(`Benchmark worker encerrou com código ${code}.`));
  });
});
const report = { ...result, workerRoundTripMs: performance.now() - roundTripStart };
console.log(JSON.stringify(report, null, 2));
if (result.maxCalculationMs >= 50) {
  throw new Error(`Benchmark excedeu 50 ms: máximo ${result.maxCalculationMs.toFixed(2)} ms.`);
}
