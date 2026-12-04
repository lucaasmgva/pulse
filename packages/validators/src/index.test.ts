/**
 * @arquivo  packages/validators/src/index.test.ts
 * @resumo   Garante normalização de e-mail e rejeição de credenciais fracas.
 * @porque   Esses limites são uma defesa no servidor, não uma sugestão visual do formulário.
 * @modulo   M6 Formulários e segurança
 */
import { describe, expect, it } from 'vitest';
import { createWalletSchema, holdingSchema, marketSymbolSchema, signUpSchema } from './index.js';

describe('signUpSchema', () => {
  it('normalizes the email and rejects a short password', () => {
    expect(
      signUpSchema.parse({ name: 'Ana', email: ' ANA@PULSE.LOCAL ', password: 'password8' }).email,
    ).toBe('ana@pulse.local');
    expect(
      signUpSchema.safeParse({ name: 'Ana', email: 'ana@pulse.local', password: 'short' }).success,
    ).toBe(false);
  });
});

describe('marketSymbolSchema', () => {
  it('normalizes symbols and rejects unsafe identifiers', () => {
    expect(marketSymbolSchema.parse(' btc.d ')).toBe('BTC.D');
    expect(marketSymbolSchema.safeParse('../BTC').success).toBe(false);
  });
});

describe('portfolio schemas', () => {
  it('normalizes currency and rejects unsafe financial inputs', () => {
    expect(createWalletSchema.parse({ name: ' Longo prazo ', baseCurrency: ' usd ' })).toEqual({
      name: 'Longo prazo',
      baseCurrency: 'USD',
    });
    expect(holdingSchema.safeParse({ quantity: 0, averageCostUsd: 100 }).success).toBe(false);
    expect(holdingSchema.safeParse({ quantity: 1, averageCostUsd: -1 }).success).toBe(false);
  });
});
