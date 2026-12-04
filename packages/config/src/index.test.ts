/**
 * @arquivo  packages/config/src/index.test.ts
 * @resumo   Protege o contrato mock-first da configuração compartilhada.
 * @porque   Uma inversão desse padrão transformaria uma instalação inicial em dependência de credenciais.
 * @modulo   M1 Fundação
 */
import { describe, expect, it } from 'vitest';
import { getRuntimeConfig } from './index.js';

describe('getRuntimeConfig', () => {
  it('uses mock mode when MOCK_MODE is absent', () => {
    expect(getRuntimeConfig({}).mode).toBe('mock');
  });

  it('allows real adapters only through an explicit opt-in', () => {
    expect(getRuntimeConfig({ MOCK_MODE: 'false' }).mode).toBe('real');
  });
});
