/**
 * @arquivo  packages/simulation/vitest.config.ts
 * @resumo   Impõe a cobertura mínima verificável do motor financeiro puro.
 * @porque   A F7 exige 95%; o gate falha em vez de depender de leitura manual do relatório.
 * @modulo   M9 Máquina do Tempo
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/engine.ts', 'src/worker-client.ts', 'src/worker-protocol.ts'],
      thresholds: { lines: 95, functions: 95, statements: 95, branches: 95 },
      reporter: ['text', 'json-summary'],
    },
  },
});
