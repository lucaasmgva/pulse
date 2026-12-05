/**
 * @arquivo  packages/simulation/src/worker-protocol.test.ts
 * @resumo   Verifica respostas serializáveis de sucesso e falha do Worker.
 * @porque   A thread principal precisa correlacionar chamadas sem receber exceções não tratadas.
 * @modulo   M9 Máquina do Tempo
 */
import { expect, it } from 'vitest';
import { handleSimulationRequest } from './worker-protocol.js';

it('returns a correlated success response and serializes validation errors', () => {
  const base = {
    id: 'request-1',
    type: 'RUN_SIMULATION' as const,
    input: {
      allocations: [{ symbol: 'BTC', weightPercent: 100 }],
      initialValueBrl: 100,
      startDate: '2024-01-01',
      endDate: '2024-01-01',
      pricesUsdBySymbol: { BTC: [{ date: '2024-01-01', value: 10 }] },
      usdToBrl: [{ date: '2024-01-01', value: 5 }],
      rebalancePolicy: 'never' as const,
    },
  };
  expect(handleSimulationRequest(base)).toMatchObject({ id: 'request-1', ok: true });
  expect(
    handleSimulationRequest({ ...base, input: { ...base.input, initialValueBrl: 0 } }),
  ).toEqual({
    id: 'request-1',
    ok: false,
    error: 'O valor inicial deve ser positivo.',
  });
});
