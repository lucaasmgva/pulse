/**
 * @arquivo apps/gql-api/src/contract.test.ts
 * @resumo Garante que tRPC e GraphQL entregam a mesma lista pública de moedas.
 * @porque O critério de aceite compara protocolos sobre uma única fonte de verdade.
 * @modulo M8 Camada de API
 */
import { createTrpcCaller, type TrpcServices } from '@pulse/api-trpc';
import { describe, expect, it, vi } from 'vitest';
import { createPulseYoga } from './yoga.js';

const services: TrpcServices = {
  listWallets: vi.fn(),
  createWallet: vi.fn(),
  getWallet: vi.fn(),
  updateWallet: vi.fn(),
  removeWallet: vi.fn(),
  upsertHolding: vi.fn(),
  removeHolding: vi.fn(),
  listAlerts: vi.fn(),
  createAlert: vi.fn(),
  updateAlert: vi.fn(),
  removeAlert: vi.fn(),
  listAlertEvents: vi.fn(),
  listNotificationOutbox: vi.fn(),
  savePushSubscription: vi.fn(),
  evaluateAlertTick: vi.fn(),
  listAdminUsers: vi.fn(),
  listAdminAuditLogs: vi.fn(),
};

describe('contrato de mercado entre protocolos', () => {
  it('retorna símbolos e dados idênticos por tRPC e GraphQL', async () => {
    const trpcMarket = await createTrpcCaller({ session: null, services }).market.list();
    const yoga = createPulseYoga({
      prisma: { scenario: { findMany: vi.fn(async () => []) } } as never,
    });
    const response = await yoga.fetch('http://localhost/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query:
          '{ market { symbol name kind priceUsd change24hPercent marketCapUsd volume24hUsd sparkline } }',
      }),
    });
    const graphqlResult = (await response.json()) as { data: { market: unknown[] } };
    expect(graphqlResult.data.market).toEqual(trpcMarket);
  });
});
