/**
 * @arquivo  packages/simulation/src/types.ts
 * @resumo   Define o contrato serializável do motor e do replay.
 * @porque   Tipos explícitos mantêm Worker, testes e futura UI da F8 no mesmo protocolo.
 * @modulo   M9 Máquina do Tempo
 */
export type RebalancePolicy = 'never' | 'monthly' | 'quarterly';

export interface AllocationInput {
  readonly symbol: string;
  readonly weightPercent: number;
}

export interface DatedValue {
  readonly date: string;
  readonly value: number;
}

export interface SimulationInput {
  readonly allocations: readonly AllocationInput[];
  readonly initialValueBrl: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly pricesUsdBySymbol: Readonly<Record<string, readonly DatedValue[]>>;
  readonly usdToBrl: readonly DatedValue[];
  readonly rebalancePolicy: RebalancePolicy;
  readonly feePercent?: number;
}

export type SimulationEvent =
  | { readonly type: 'INITIAL_ALLOCATION'; readonly date: string; readonly cashUsd: number }
  | {
      readonly type: 'DEFERRED_ALLOCATION';
      readonly date: string;
      readonly symbol: string;
      readonly cashUsd: number;
    }
  | {
      readonly type: 'DEFERRED_INVESTED';
      readonly date: string;
      readonly symbol: string;
      readonly amountUsd: number;
    }
  | {
      readonly type: 'REBALANCED';
      readonly date: string;
      readonly turnoverUsd: number;
      readonly feeUsd: number;
    };

export interface PortfolioPoint {
  readonly date: string;
  readonly valueUsd: number;
  readonly valueBrl: number;
  readonly baselineUsd: number;
  readonly baselineBrl: number;
  readonly cumulativeReturnPercent: number;
  readonly drawdownPercent: number;
}

export interface SimulationResult {
  readonly series: readonly PortfolioPoint[];
  readonly cumulativeReturnPercent: number;
  readonly maximumDrawdownPercent: number;
  readonly baselineReturnPercent: number;
  readonly totalFeesUsd: number;
  readonly events: readonly SimulationEvent[];
}

export type SimulationWorkerRequest = {
  readonly id: string;
  readonly type: 'RUN_SIMULATION';
  readonly input: SimulationInput;
};

export type SimulationWorkerResponse =
  | { readonly id: string; readonly ok: true; readonly result: SimulationResult }
  | { readonly id: string; readonly ok: false; readonly error: string };
