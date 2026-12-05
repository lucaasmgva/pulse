/** @arquivo packages/api-trpc/src/index.test.ts @resumo Testa contrato público e autorização do router tRPC. @modulo M8 Camada de API */
import { publicMarketQuotesFixture } from '@pulse/fixtures';
import { describe, expect, it, vi } from 'vitest';
import { createTrpcCaller, type TrpcServices } from './index.js';

const services: TrpcServices = {
  listWallets: vi.fn(async () => ({ wallets: [], nextCursor: null })),
  createWallet: vi.fn(async () => ({ id: 'wallet-1' })),
  getWallet: vi.fn(async () => ({ id: 'wallet-1' })),
  updateWallet: vi.fn(async () => ({ id: 'wallet-1' })),
  removeWallet: vi.fn(async () => true),
  upsertHolding: vi.fn(async () => true),
  removeHolding: vi.fn(async () => true),
  listAlerts: vi.fn(async () => ({ alerts: [], nextCursor: null })),
  createAlert: vi.fn(async () => ({ id: 'alert-1' })),
  updateAlert: vi.fn(async () => true),
  removeAlert: vi.fn(async () => true),
  listAlertEvents: vi.fn(async () => []),
  listNotificationOutbox: vi.fn(async () => []),
  savePushSubscription: vi.fn(async () => ({ id: 'subscription-1' })),
  evaluateAlertTick: vi.fn(async () => ({ evaluated: 1, triggered: 1 })),
  listAdminUsers: vi.fn(async () => ({ users: [], nextCursor: null })),
  listAdminAuditLogs: vi.fn(async () => ({ auditLogs: [], nextCursor: null })),
};

describe('appRouter', () => {
  it('expõe a lista determinística de mercado', async () => {
    const caller = createTrpcCaller({ session: null, services });
    await expect(caller.market.list()).resolves.toEqual(publicMarketQuotesFixture);
  });

  it('rejeita carteira sem sessão e administração sem papel ADMIN', async () => {
    const anonymous = createTrpcCaller({ session: null, services });
    await expect(anonymous.portfolio.wallets({ limit: 20 })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    const user = createTrpcCaller({
      session: { user: { id: 'user-1', role: 'USER' } },
      services,
    });
    await expect(user.admin.users({ limit: 20 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('executa mutação autenticada e rejeita símbolo fora do catálogo', async () => {
    const caller = createTrpcCaller({
      session: { user: { id: 'user-1', role: 'USER' } },
      services,
    });
    await expect(
      caller.portfolio.create({ name: 'Longo prazo', baseCurrency: 'USD' }),
    ).resolves.toEqual({ id: 'wallet-1' });
    await expect(
      caller.alerts.create({ symbol: 'UNKNOWN', condition: 'ABOVE', threshold: 10 }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });
});
