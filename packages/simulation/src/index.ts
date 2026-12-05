/**
 * @arquivo  packages/simulation/src/index.ts
 * @resumo   Publica a API estável do motor da Máquina do Tempo.
 * @porque   Consumidores não precisam conhecer a organização interna do cálculo e do Worker.
 * @modulo   M9 Máquina do Tempo
 */
export { simulatePortfolio } from './engine.js';
export type {
  AllocationInput,
  DatedValue,
  PortfolioPoint,
  RebalancePolicy,
  SimulationEvent,
  SimulationInput,
  SimulationResult,
  SimulationWorkerRequest,
  SimulationWorkerResponse,
} from './types.js';
export { runSimulationInWorker, type SimulationWorkerPort } from './worker-client.js';
export { handleSimulationRequest } from './worker-protocol.js';
