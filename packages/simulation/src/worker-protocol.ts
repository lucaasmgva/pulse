/**
 * @arquivo  packages/simulation/src/worker-protocol.ts
 * @resumo   Adapta o motor puro ao protocolo request/response do Web Worker.
 * @porque   Testar o protocolo fora do global do navegador evita acoplar matemática a infraestrutura.
 * @modulo   M9 Máquina do Tempo
 */
import { simulatePortfolio } from './engine.js';
import type { SimulationWorkerRequest, SimulationWorkerResponse } from './types.js';

export function handleSimulationRequest(
  request: SimulationWorkerRequest,
): SimulationWorkerResponse {
  try {
    return { id: request.id, ok: true, result: simulatePortfolio(request.input) };
  } catch (error) {
    return {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : 'Erro desconhecido.',
    };
  }
}
