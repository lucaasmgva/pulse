/**
 * @arquivo  packages/validators/src/index.test.ts
 * @resumo   Garante normalização de e-mail e rejeição de credenciais fracas.
 * @porque   Esses limites são uma defesa no servidor, não uma sugestão visual do formulário.
 * @modulo   M6 Formulários e segurança
 */
import { describe, expect, it } from 'vitest';
import {
  adminAuditLogListQuerySchema,
  adminUserListQuerySchema,
  alertListQuerySchema,
  createAlertSchema,
  createScenarioSchema,
  createWalletSchema,
  holdingSchema,
  marketSymbolSchema,
  signUpSchema,
  walletListQuerySchema,
  watchlistListQuerySchema,
} from './index.js';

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
    expect(watchlistListQuerySchema.parse({ limit: '25' }).limit).toBe(25);
    expect(walletListQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
  });
});

describe('alert schemas', () => {
  it('normalizes symbols and bounds financial/pagination inputs', () => {
    expect(
      createAlertSchema.parse({ symbol: ' btc ', condition: 'ABOVE', threshold: 100 }),
    ).toEqual({
      symbol: 'BTC',
      condition: 'ABOVE',
      threshold: 100,
    });
    expect(
      createAlertSchema.safeParse({ symbol: 'BTC', condition: 'BETWEEN', threshold: 1 }).success,
    ).toBe(false);
    expect(
      createAlertSchema.safeParse({ symbol: 'BTC', condition: 'BELOW', threshold: -1 }).success,
    ).toBe(false);
    expect(alertListQuerySchema.parse({ limit: '100' }).limit).toBe(100);
    expect(alertListQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
  });
});

describe('scenario schemas', () => {
  it('requires unique known-shape allocations totaling one hundred percent', () => {
    const valid = createScenarioSchema.parse({
      name: ' Balanceado ',
      payload: {
        initialCapitalUsd: 10000,
        horizonDays: 365,
        allocations: [
          { symbol: ' btc ', allocationPercent: 60 },
          { symbol: 'ETH', allocationPercent: 40 },
        ],
      },
    });
    expect(valid.name).toBe('Balanceado');
    expect(valid.payload.allocations[0]?.symbol).toBe('BTC');
    expect(valid.published).toBe(false);
    expect(
      createScenarioSchema.safeParse({
        name: 'Inválido',
        payload: {
          initialCapitalUsd: 1000,
          horizonDays: 30,
          allocations: [{ symbol: 'BTC', allocationPercent: 90 }],
        },
      }).success,
    ).toBe(false);
  });
});

describe('admin collection schemas', () => {
  it('bounds pagination and accepts only known roles and audit events', () => {
    expect(adminUserListQuerySchema.parse({ limit: '50', role: 'ADMIN' })).toEqual({
      limit: 50,
      role: 'ADMIN',
    });
    expect(adminUserListQuerySchema.safeParse({ role: 'OWNER' }).success).toBe(false);
    expect(adminAuditLogListQuerySchema.parse({ event: 'SIGN_IN_FAILURE' }).event).toBe(
      'SIGN_IN_FAILURE',
    );
    expect(adminAuditLogListQuerySchema.safeParse({ event: 'TOKEN_DUMPED' }).success).toBe(false);
  });
});
