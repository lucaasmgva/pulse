/**
 * @arquivo  packages/simulation/src/worker.ts
 * @resumo   Executa a simulação fora da thread principal por `postMessage` tipado.
 * @porque   A futura UI pode reproduzir anos de dados sem bloquear interação ou animação.
 * @modulo   M9 Máquina do Tempo
 */
/// <reference lib="webworker" />
import type { SimulationWorkerRequest } from './types.js';
import { handleSimulationRequest } from './worker-protocol.js';

const workerScope = self as DedicatedWorkerGlobalScope;

workerScope.addEventListener('message', (event: MessageEvent<SimulationWorkerRequest>) => {
  workerScope.postMessage(handleSimulationRequest(event.data));
});
