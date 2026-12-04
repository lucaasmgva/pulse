/**
 * @arquivo  packages/config/src/index.ts
 * @resumo   Expõe a leitura tipada das opções compartilhadas de execução do Pulse.
 * @porque   O mock-first é uma decisão transversal; centralizá-la evita que cada adaptador interprete ambiente de forma diferente.
 * @antes    Variáveis eram lidas dispersamente com coerções implícitas e resultados divergentes.
 * @agora    Uma função pura torna o comportamento testável antes de haver serviços externos.
 * @modulo   M1 Fundação
 */
export type RuntimeMode = 'mock' | 'real';

export interface RuntimeConfig {
  readonly mode: RuntimeMode;
}

/** Retorna mock por padrão para que um clone novo funcione sem segredos. */
export function getRuntimeConfig(environment: NodeJS.ProcessEnv): RuntimeConfig {
  return { mode: environment.MOCK_MODE === 'false' ? 'real' : 'mock' };
}
