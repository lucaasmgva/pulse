/**
 * @arquivo  packages/simulation/src/worker-client.ts
 * @resumo   Converte o protocolo de mensagens do Worker em uma Promise tipada e cancelável por erro.
 * @porque   A UI da F8 não deve duplicar correlação, narrowing e remoção de listeners.
 * @modulo   M9 Máquina do Tempo
 */
import type {
  SimulationInput,
  SimulationResult,
  SimulationWorkerRequest,
  SimulationWorkerResponse,
} from './types.js';

export interface SimulationWorkerPort {
  postMessage(message: SimulationWorkerRequest): void;
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent<SimulationWorkerResponse>) => void,
  ): void;
  addEventListener(type: 'error', listener: (event: ErrorEvent) => void): void;
  removeEventListener(
    type: 'message',
    listener: (event: MessageEvent<SimulationWorkerResponse>) => void,
  ): void;
  removeEventListener(type: 'error', listener: (event: ErrorEvent) => void): void;
}

export function runSimulationInWorker(
  worker: SimulationWorkerPort,
  requestId: string,
  input: SimulationInput,
): Promise<SimulationResult> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
    };
    const onMessage = (event: MessageEvent<SimulationWorkerResponse>) => {
      if (event.data.id !== requestId) return;
      cleanup();
      if (event.data.ok) resolve(event.data.result);
      else reject(new Error(event.data.error));
    };
    const onError = (event: ErrorEvent) => {
      cleanup();
      reject(new Error(event.message || 'Falha no Web Worker de simulação.'));
    };
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.postMessage({ id: requestId, type: 'RUN_SIMULATION', input });
  });
}
