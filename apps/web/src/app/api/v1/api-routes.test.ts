/**
 * @arquivo  apps/web/src/app/api/v1/api-routes.test.ts
 * @resumo   Exercita contratos HTTP v1 sem servidor Next ou banco compartilhado.
 * @porque   Erros de autorização, escopo de usuário e serialização são parte da API pública.
 * @modulo   M8 Camada de API
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const session = {
  session: { id: 'session-1', token: 'token-1', expiresAt: new Date('2026-12-11T00:00:00.000Z') },
  user: { id: 'user-1', name: 'Ana', email: 'ana@pulse.local', role: 'USER' as const },
};

const mocks = vi.hoisted(() => ({
  getSnapshot: vi.fn(),
  getSession: vi.fn(),
  getWatchlist: vi.fn(),
  decodeWatchlistCursor: vi.fn(),
  addWatchlist: vi.fn(),
  removeWatchlist: vi.fn(),
  listWallets: vi.fn(),
  decodeWalletCursor: vi.fn(),
  createWallet: vi.fn(),
  getWallet: vi.fn(),
  upsertHolding: vi.fn(),
  removeHolding: vi.fn(),
  listAlerts: vi.fn(),
  createAlert: vi.fn(),
  updateAlert: vi.fn(),
  removeAlert: vi.fn(),
  decodeAlertCursor: vi.fn(),
  listScenarios: vi.fn(),
  createScenario: vi.fn(),
  getScenario: vi.fn(),
  updateScenario: vi.fn(),
  removeScenario: vi.fn(),
  decodeScenarioCursor: vi.fn(),
  listAdminUsers: vi.fn(),
  listAdminAuditLogs: vi.fn(),
  decodeAdminCursor: vi.fn(),
}));

vi.mock('../../../lib/market/market-data', () => ({ getMarketSnapshot: mocks.getSnapshot }));
vi.mock('../../../lib/auth/session', () => ({ getPulseSession: mocks.getSession }));
vi.mock('../../../lib/market/watchlist', () => ({
  listWatchlistItems: mocks.getWatchlist,
  decodeWatchlistCursor: mocks.decodeWatchlistCursor,
  addWatchlistSymbol: mocks.addWatchlist,
  removeWatchlistSymbol: mocks.removeWatchlist,
}));
vi.mock('../../../lib/portfolio/wallets', () => ({
  listWallets: mocks.listWallets,
  decodeWalletCursor: mocks.decodeWalletCursor,
  createWallet: mocks.createWallet,
  getWallet: mocks.getWallet,
  upsertHolding: mocks.upsertHolding,
  removeHolding: mocks.removeHolding,
}));
vi.mock('../../../lib/alerts/alerts', () => ({
  listAlerts: mocks.listAlerts,
  createAlert: mocks.createAlert,
  updateAlertActive: mocks.updateAlert,
  removeAlert: mocks.removeAlert,
  decodeAlertCursor: mocks.decodeAlertCursor,
}));
vi.mock('../../../lib/scenarios/scenarios', () => ({
  listScenarios: mocks.listScenarios,
  createScenario: mocks.createScenario,
  getScenario: mocks.getScenario,
  updateScenario: mocks.updateScenario,
  removeScenario: mocks.removeScenario,
  decodeScenarioCursor: mocks.decodeScenarioCursor,
}));
vi.mock('../../../lib/admin/admin', () => ({
  listAdminUsers: mocks.listAdminUsers,
  listAdminAuditLogs: mocks.listAdminAuditLogs,
  decodeAdminCursor: mocks.decodeAdminCursor,
}));

import { GET as getAdminAuditLogs } from './admin/audit-logs/route';
import { GET as getAdminUsers } from './admin/users/route';
import { DELETE as deleteAlert, PATCH as patchAlert } from './alerts/[alertId]/route';
import { GET as getAlerts, POST as postAlert } from './alerts/route';
import { GET as getMarket } from './market/route';
import {
  DELETE as deleteScenario,
  GET as getScenario,
  PUT as putScenario,
} from './scenarios/[scenarioId]/route';
import { GET as getScenarios, POST as postScenario } from './scenarios/route';
import {
  DELETE as deleteHolding,
  PUT as putHolding,
} from './wallets/[walletId]/holdings/[symbol]/route';
import { GET as getWalletDetail } from './wallets/[walletId]/route';
import { GET as getWallet, POST as postWallets } from './wallets/route';
import { DELETE, PUT } from './watchlist/[symbol]/route';
import { GET as getWatchlist } from './watchlist/route';

const btcContext = { params: Promise.resolve({ symbol: 'btc' }) };
const walletId = '70000000-0000-4000-8000-000000000001';
const walletContext = { params: Promise.resolve({ walletId }) };
const holdingContext = { params: Promise.resolve({ walletId, symbol: 'btc' }) };
const alertId = '80000000-0000-4000-8000-000000000001';
const alertContext = { params: Promise.resolve({ alertId }) };
const scenarioId = '90000000-0000-4000-8000-000000000001';
const scenarioContext = { params: Promise.resolve({ scenarioId }) };
const scenarioPayload = {
  initialCapitalUsd: 10000,
  horizonDays: 365,
  allocations: [
    { symbol: 'BTC', allocationPercent: 60 },
    { symbol: 'ETH', allocationPercent: 40 },
  ],
};

describe('API REST v1', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue(session);
    mocks.decodeAlertCursor.mockReturnValue({
      createdAt: '2026-12-04T12:00:00.000Z',
      id: alertId,
    });
    mocks.decodeWatchlistCursor.mockReturnValue({
      createdAt: '2026-12-04T09:00:00.000Z',
      id: '60000000-0000-4000-8000-000000000001',
    });
    mocks.decodeWalletCursor.mockReturnValue({
      createdAt: '2026-12-04T10:00:00.000Z',
      id: walletId,
    });
    mocks.decodeScenarioCursor.mockReturnValue({
      createdAt: '2026-12-04T12:00:00.000Z',
      id: scenarioId,
    });
    mocks.decodeAdminCursor.mockReturnValue({
      createdAt: '2026-12-04T12:00:00.000Z',
      id: 'a0000000-0000-4000-8000-000000000001',
    });
  });

  it('serializes the public market snapshot without Date instances', async () => {
    mocks.getSnapshot.mockResolvedValue({
      quotes: [
        { symbol: 'BTC', name: 'Bitcoin', kind: 'crypto', priceUsd: 100, change24hPercent: 1 },
      ],
      observedAt: new Date('2026-12-04T12:00:00.000Z'),
      source: 'mock',
      isDelayed: true,
    });

    const response = await getMarket();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('max-age=30');
    await expect(response.json()).resolves.toMatchObject({
      data: { observedAt: '2026-12-04T12:00:00.000Z', source: 'mock', isDelayed: true },
      meta: { apiVersion: 'v1' },
    });
  });

  it('rejects a private collection without a session', async () => {
    mocks.getSession.mockResolvedValue(null);

    const response = await getWatchlist(new Request('http://localhost/api/v1/watchlist'));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Autenticação obrigatória.' },
    });
    expect(mocks.getWatchlist).not.toHaveBeenCalled();
  });

  it('uses the authenticated user as the only watchlist scope', async () => {
    mocks.getWatchlist.mockResolvedValue({ symbols: ['BTC', 'ETH'], nextCursor: 'next-watchlist' });

    const response = await getWatchlist(
      new Request('http://localhost/api/v1/watchlist?limit=2&cursor=opaque'),
    );

    expect(response.status).toBe(200);
    expect(mocks.decodeWatchlistCursor).toHaveBeenCalledWith('opaque');
    expect(mocks.getWatchlist).toHaveBeenCalledWith('user-1', {
      limit: 2,
      cursor: {
        createdAt: '2026-12-04T09:00:00.000Z',
        id: '60000000-0000-4000-8000-000000000001',
      },
    });
    await expect(response.json()).resolves.toEqual({
      data: { symbols: ['BTC', 'ETH'] },
      meta: { apiVersion: 'v1', nextCursor: 'next-watchlist' },
    });
  });

  it('rejects invalid watchlist pagination', async () => {
    mocks.decodeWatchlistCursor.mockReturnValue(null);

    const response = await getWatchlist(
      new Request('http://localhost/api/v1/watchlist?cursor=invalid'),
    );

    expect(response.status).toBe(400);
    expect(mocks.getWatchlist).not.toHaveBeenCalled();
  });

  it('normalizes a symbol and makes PUT/DELETE idempotent domain calls', async () => {
    const putResponse = await PUT(new Request('http://localhost/api/v1/watchlist/btc'), btcContext);
    const deleteResponse = await DELETE(
      new Request('http://localhost/api/v1/watchlist/btc'),
      btcContext,
    );

    expect(putResponse.status).toBe(204);
    expect(deleteResponse.status).toBe(204);
    expect(mocks.addWatchlist).toHaveBeenCalledWith('user-1', 'BTC');
    expect(mocks.removeWatchlist).toHaveBeenCalledWith('user-1', 'BTC');
  });

  it('does not persist unknown symbols', async () => {
    const response = await PUT(new Request('http://localhost/api/v1/watchlist/nope'), {
      params: Promise.resolve({ symbol: 'nope' }),
    });

    expect(response.status).toBe(404);
    expect(mocks.addWatchlist).not.toHaveBeenCalled();
  });

  it('lists and creates wallets only for the authenticated user', async () => {
    mocks.listWallets.mockResolvedValue({
      wallets: [
        {
          id: walletId,
          name: 'Principal',
          baseCurrency: 'USD',
          createdAt: new Date('2026-12-04T12:00:00.000Z'),
        },
      ],
      nextCursor: 'next-wallet',
    });
    mocks.createWallet.mockResolvedValue({
      id: walletId,
      name: 'Longo prazo',
      baseCurrency: 'USD',
      createdAt: new Date('2026-12-04T12:00:00.000Z'),
    });

    const listResponse = await getWallet(
      new Request('http://localhost/api/v1/wallets?limit=5&cursor=opaque'),
    );
    const createResponse = await postWallets(
      new Request('http://localhost/api/v1/wallets', {
        method: 'POST',
        body: JSON.stringify({ name: ' Longo prazo ', baseCurrency: ' usd ' }),
      }),
    );

    expect(mocks.decodeWalletCursor).toHaveBeenCalledWith('opaque');
    expect(mocks.listWallets).toHaveBeenCalledWith('user-1', {
      limit: 5,
      cursor: { createdAt: '2026-12-04T10:00:00.000Z', id: walletId },
    });
    expect(mocks.createWallet).toHaveBeenCalledWith('user-1', {
      name: 'Longo prazo',
      baseCurrency: 'USD',
    });
    expect(listResponse.status).toBe(200);
    expect(createResponse.status).toBe(201);
    await expect(listResponse.json()).resolves.toMatchObject({
      data: { wallets: [{ id: walletId, createdAt: '2026-12-04T12:00:00.000Z' }] },
      meta: { nextCursor: 'next-wallet' },
    });
    await expect(createResponse.json()).resolves.toMatchObject({
      data: { wallet: { id: walletId, createdAt: '2026-12-04T12:00:00.000Z' } },
    });
  });

  it('rejects malformed bodies and duplicate wallet names', async () => {
    mocks.createWallet.mockResolvedValue(null);

    const malformed = await postWallets(
      new Request('http://localhost/api/v1/wallets', { method: 'POST', body: '{invalid' }),
    );
    const duplicate = await postWallets(
      new Request('http://localhost/api/v1/wallets', {
        method: 'POST',
        body: JSON.stringify({ name: 'Principal' }),
      }),
    );

    expect(malformed.status).toBe(400);
    expect(duplicate.status).toBe(409);
  });

  it('returns a wallet detail only from the authenticated scope', async () => {
    mocks.getWallet.mockResolvedValue({
      id: walletId,
      name: 'Principal',
      baseCurrency: 'USD',
      createdAt: new Date('2026-12-04T12:00:00.000Z'),
      holdings: [{ symbol: 'BTC', quantity: 1.25, averageCostUsd: 50000 }],
    });

    const response = await getWalletDetail(
      new Request(`http://localhost/api/v1/wallets/${walletId}`),
      walletContext,
    );

    expect(response.status).toBe(200);
    expect(mocks.getWallet).toHaveBeenCalledWith('user-1', walletId);
    await expect(response.json()).resolves.toMatchObject({
      data: { wallet: { holdings: [{ symbol: 'BTC' }] } },
    });
  });

  it('updates/removes holdings and hides wallets outside the session scope', async () => {
    mocks.upsertHolding.mockResolvedValue(true);
    mocks.removeHolding.mockResolvedValue(false);

    const update = await putHolding(
      new Request(`http://localhost/api/v1/wallets/${walletId}/holdings/btc`, {
        method: 'PUT',
        body: JSON.stringify({ quantity: 2, averageCostUsd: 45000 }),
      }),
      holdingContext,
    );
    const remove = await deleteHolding(
      new Request(`http://localhost/api/v1/wallets/${walletId}/holdings/btc`, { method: 'DELETE' }),
      holdingContext,
    );

    expect(update.status).toBe(204);
    expect(mocks.upsertHolding).toHaveBeenCalledWith('user-1', walletId, 'BTC', {
      quantity: 2,
      averageCostUsd: 45000,
    });
    expect(remove.status).toBe(404);
    expect(mocks.removeHolding).toHaveBeenCalledWith('user-1', walletId, 'BTC');
  });

  it('lists alerts with a bounded opaque cursor', async () => {
    mocks.listAlerts.mockResolvedValue({
      alerts: [
        {
          id: alertId,
          symbol: 'BTC',
          condition: 'ABOVE',
          threshold: 100000,
          active: true,
          createdAt: new Date('2026-12-04T12:00:00.000Z'),
        },
      ],
      nextCursor: 'next-page',
    });

    const response = await getAlerts(
      new Request('http://localhost/api/v1/alerts?limit=10&cursor=opaque'),
    );

    expect(response.status).toBe(200);
    expect(mocks.decodeAlertCursor).toHaveBeenCalledWith('opaque');
    expect(mocks.listAlerts).toHaveBeenCalledWith('user-1', {
      limit: 10,
      cursor: { createdAt: '2026-12-04T12:00:00.000Z', id: alertId },
    });
    await expect(response.json()).resolves.toMatchObject({
      data: { alerts: [{ createdAt: '2026-12-04T12:00:00.000Z' }] },
      meta: { nextCursor: 'next-page' },
    });
  });

  it('rejects invalid alert pagination and creates normalized alerts', async () => {
    mocks.decodeAlertCursor.mockReturnValue(null);
    mocks.createAlert.mockResolvedValue({
      id: alertId,
      symbol: 'BTC',
      condition: 'BELOW',
      threshold: 40000,
      active: true,
      createdAt: new Date('2026-12-04T12:00:00.000Z'),
    });

    const invalidCursor = await getAlerts(
      new Request('http://localhost/api/v1/alerts?cursor=invalid'),
    );
    const created = await postAlert(
      new Request('http://localhost/api/v1/alerts', {
        method: 'POST',
        body: JSON.stringify({ symbol: ' btc ', condition: 'BELOW', threshold: 40000 }),
      }),
    );

    expect(invalidCursor.status).toBe(400);
    expect(created.status).toBe(201);
    expect(mocks.createAlert).toHaveBeenCalledWith('user-1', {
      symbol: 'BTC',
      condition: 'BELOW',
      threshold: 40000,
    });
  });

  it('updates and removes alerts only inside the session scope', async () => {
    mocks.updateAlert.mockResolvedValue(true);
    mocks.removeAlert.mockResolvedValue(false);

    const patched = await patchAlert(
      new Request(`http://localhost/api/v1/alerts/${alertId}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: false }),
      }),
      alertContext,
    );
    const removed = await deleteAlert(
      new Request(`http://localhost/api/v1/alerts/${alertId}`, { method: 'DELETE' }),
      alertContext,
    );

    expect(patched.status).toBe(204);
    expect(removed.status).toBe(404);
    expect(mocks.removeAlert).toHaveBeenCalledWith('user-1', alertId);
  });

  it('rejects invalid wallet pagination', async () => {
    mocks.decodeWalletCursor.mockReturnValue(null);

    const response = await getWallet(new Request('http://localhost/api/v1/wallets?cursor=invalid'));

    expect(response.status).toBe(400);
    expect(mocks.listWallets).not.toHaveBeenCalled();
  });

  it('lists paginated scenarios and returns an owned detail', async () => {
    const scenario = {
      id: scenarioId,
      name: 'Balanceado',
      payload: scenarioPayload,
      published: false,
      createdAt: new Date('2026-12-04T12:00:00.000Z'),
    };
    mocks.listScenarios.mockResolvedValue({ scenarios: [scenario], nextCursor: 'next-scenario' });
    mocks.getScenario.mockResolvedValue(scenario);

    const list = await getScenarios(
      new Request('http://localhost/api/v1/scenarios?limit=5&cursor=opaque'),
    );
    const detail = await getScenario(
      new Request(`http://localhost/api/v1/scenarios/${scenarioId}`),
      scenarioContext,
    );

    expect(mocks.listScenarios).toHaveBeenCalledWith('user-1', {
      limit: 5,
      cursor: { createdAt: '2026-12-04T12:00:00.000Z', id: scenarioId },
    });
    expect(list.status).toBe(200);
    expect(detail.status).toBe(200);
    expect(mocks.getScenario).toHaveBeenCalledWith('user-1', scenarioId);
  });

  it('creates private scenarios but forbids USER publication', async () => {
    mocks.createScenario.mockResolvedValue({
      id: scenarioId,
      name: 'Balanceado',
      payload: scenarioPayload,
      published: false,
      createdAt: new Date('2026-12-04T12:00:00.000Z'),
    });

    const privateScenario = await postScenario(
      new Request('http://localhost/api/v1/scenarios', {
        method: 'POST',
        body: JSON.stringify({ name: ' Balanceado ', payload: scenarioPayload }),
      }),
    );
    const publishedScenario = await postScenario(
      new Request('http://localhost/api/v1/scenarios', {
        method: 'POST',
        body: JSON.stringify({ name: 'Público', payload: scenarioPayload, published: true }),
      }),
    );

    expect(privateScenario.status).toBe(201);
    expect(mocks.createScenario).toHaveBeenCalledWith('user-1', {
      name: 'Balanceado',
      payload: scenarioPayload,
      published: false,
    });
    expect(publishedScenario.status).toBe(403);
  });

  it('allows PRO publication and maps update conflicts', async () => {
    mocks.getSession.mockResolvedValue({ ...session, user: { ...session.user, role: 'PRO' } });
    mocks.createScenario.mockResolvedValue({
      id: scenarioId,
      name: 'Público',
      payload: scenarioPayload,
      published: true,
      createdAt: new Date('2026-12-04T12:00:00.000Z'),
    });
    mocks.updateScenario.mockResolvedValue('conflict');

    const created = await postScenario(
      new Request('http://localhost/api/v1/scenarios', {
        method: 'POST',
        body: JSON.stringify({ name: 'Público', payload: scenarioPayload, published: true }),
      }),
    );
    const updated = await putScenario(
      new Request(`http://localhost/api/v1/scenarios/${scenarioId}`, {
        method: 'PUT',
        body: JSON.stringify({ name: 'Duplicado', payload: scenarioPayload, published: false }),
      }),
      scenarioContext,
    );

    expect(created.status).toBe(201);
    expect(updated.status).toBe(409);
  });

  it('removes scenarios only inside the authenticated scope', async () => {
    mocks.removeScenario.mockResolvedValue(false);

    const response = await deleteScenario(
      new Request(`http://localhost/api/v1/scenarios/${scenarioId}`, { method: 'DELETE' }),
      scenarioContext,
    );

    expect(response.status).toBe(404);
    expect(mocks.removeScenario).toHaveBeenCalledWith('user-1', scenarioId);
  });

  it('forbids non-admin access to administrative collections', async () => {
    const usersResponse = await getAdminUsers(new Request('http://localhost/api/v1/admin/users'));
    const auditResponse = await getAdminAuditLogs(
      new Request('http://localhost/api/v1/admin/audit-logs'),
    );

    expect(usersResponse.status).toBe(403);
    expect(auditResponse.status).toBe(403);
    expect(mocks.listAdminUsers).not.toHaveBeenCalled();
    expect(mocks.listAdminAuditLogs).not.toHaveBeenCalled();
  });

  it('lets ADMIN paginate and filter a safe user projection', async () => {
    mocks.getSession.mockResolvedValue({ ...session, user: { ...session.user, role: 'ADMIN' } });
    mocks.listAdminUsers.mockResolvedValue({
      users: [
        {
          id: 'a0000000-0000-4000-8000-000000000002',
          name: 'Admin',
          email: 'admin@pulse.local',
          emailVerified: true,
          role: 'ADMIN',
          createdAt: new Date('2026-12-04T12:00:00.000Z'),
          updatedAt: new Date('2026-12-04T12:30:00.000Z'),
        },
      ],
      nextCursor: 'next-admin-user',
    });

    const response = await getAdminUsers(
      new Request('http://localhost/api/v1/admin/users?limit=10&role=ADMIN&cursor=opaque'),
    );

    expect(response.status).toBe(200);
    expect(mocks.listAdminUsers).toHaveBeenCalledWith({
      limit: 10,
      role: 'ADMIN',
      cursor: {
        createdAt: '2026-12-04T12:00:00.000Z',
        id: 'a0000000-0000-4000-8000-000000000001',
      },
    });
    await expect(response.json()).resolves.toEqual({
      data: {
        users: [
          {
            id: 'a0000000-0000-4000-8000-000000000002',
            name: 'Admin',
            email: 'admin@pulse.local',
            emailVerified: true,
            role: 'ADMIN',
            createdAt: '2026-12-04T12:00:00.000Z',
            updatedAt: '2026-12-04T12:30:00.000Z',
          },
        ],
      },
      meta: { apiVersion: 'v1', nextCursor: 'next-admin-user' },
    });
  });

  it('lets ADMIN filter audit events without exposing free-form detail', async () => {
    mocks.getSession.mockResolvedValue({ ...session, user: { ...session.user, role: 'ADMIN' } });
    mocks.listAdminAuditLogs.mockResolvedValue({
      auditLogs: [
        {
          id: 'a0000000-0000-4000-8000-000000000003',
          userId: 'a0000000-0000-4000-8000-000000000002',
          email: 'admin@pulse.local',
          event: 'SIGN_IN_FAILURE',
          createdAt: new Date('2026-12-04T13:00:00.000Z'),
        },
      ],
      nextCursor: null,
    });

    const response = await getAdminAuditLogs(
      new Request('http://localhost/api/v1/admin/audit-logs?event=SIGN_IN_FAILURE'),
    );

    expect(response.status).toBe(200);
    expect(mocks.listAdminAuditLogs).toHaveBeenCalledWith({
      limit: 20,
      event: 'SIGN_IN_FAILURE',
    });
    const body = await response.json();
    expect(body.data.auditLogs[0]).not.toHaveProperty('detail');
    expect(body.data.auditLogs[0].createdAt).toBe('2026-12-04T13:00:00.000Z');
  });

  it('rejects invalid administrative filters and cursors', async () => {
    mocks.getSession.mockResolvedValue({ ...session, user: { ...session.user, role: 'ADMIN' } });
    const invalidRole = await getAdminUsers(
      new Request('http://localhost/api/v1/admin/users?role=OWNER'),
    );
    mocks.decodeAdminCursor.mockReturnValue(null);
    const invalidCursor = await getAdminAuditLogs(
      new Request('http://localhost/api/v1/admin/audit-logs?cursor=invalid'),
    );

    expect(invalidRole.status).toBe(400);
    expect(invalidCursor.status).toBe(400);
  });
});
