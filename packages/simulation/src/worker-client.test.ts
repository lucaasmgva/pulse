/**
 * @arquivo  packages/simulation/src/worker-client.test.ts
 * @resumo   Testa correlação e limpeza da ponte assíncrona do Worker.
 * @porque   Respostas concorrentes não podem resolver a simulação errada nem vazar listeners.
 * @modulo   M9 Máquina do Tempo
 */
import { describe, expect, it, vi } from 'vitest';
import type { SimulationInput, SimulationWorkerResponse } from './types.js';
import { runSimulationInWorker, type SimulationWorkerPort } from './worker-client.js';

const simulationInput: SimulationInput = {
  allocations: [{ symbol: 'BTC', weightPercent: 100 }],
  initialValueBrl: 100,
  startDate: '2024-01-01',
  endDate: '2024-01-01',
  pricesUsdBySymbol: { BTC: [{ date: '2024-01-01', value: 10 }] },
  usdToBrl: [{ date: '2024-01-01', value: 5 }],
  rebalancePolicy: 'never',
};

function createPort() {
  let messageListener: ((event: MessageEvent<SimulationWorkerResponse>) => void) | undefined;
  let errorListener: ((event: ErrorEvent) => void) | undefined;
  const port: SimulationWorkerPort = {
    postMessage: vi.fn(),
    addEventListener: vi.fn((type, listener) => {
      if (type === 'message') messageListener = listener as typeof messageListener;
      else errorListener = listener as typeof errorListener;
    }),
    removeEventListener: vi.fn(),
  };
  return {
    port,
    message: (data: SimulationWorkerResponse) =>
      messageListener?.({ data } as MessageEvent<SimulationWorkerResponse>),
    error: (message: string) => errorListener?.({ message } as ErrorEvent),
  };
}

describe('runSimulationInWorker', () => {
  it('ignores another request and resolves the correlated response', async () => {
    const worker = createPort();
    const promise = runSimulationInWorker(worker.port, 'expected', simulationInput);
    worker.message({ id: 'other', ok: false, error: 'ignore' });
    const result = {
      series: [],
      cumulativeReturnPercent: 0,
      maximumDrawdownPercent: 0,
      baselineReturnPercent: 0,
      totalFeesUsd: 0,
      events: [],
    };
    worker.message({ id: 'expected', ok: true, result });
    await expect(promise).resolves.toEqual(result);
    expect(worker.port.removeEventListener).toHaveBeenCalledTimes(2);
  });

  it('rejects a domain failure or a Worker transport error', async () => {
    const domain = createPort();
    const domainPromise = runSimulationInWorker(domain.port, 'domain', simulationInput);
    domain.message({ id: 'domain', ok: false, error: 'invalid' });
    await expect(domainPromise).rejects.toThrow('invalid');

    const transport = createPort();
    const transportPromise = runSimulationInWorker(transport.port, 'transport', simulationInput);
    transport.error('worker crashed');
    await expect(transportPromise).rejects.toThrow('worker crashed');

    const fallback = createPort();
    const fallbackPromise = runSimulationInWorker(fallback.port, 'fallback', simulationInput);
    fallback.error('');
    await expect(fallbackPromise).rejects.toThrow('Falha no Web Worker de simulação.');
  });
});
