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
  addWatchlist: vi.fn(),
  removeWatchlist: vi.fn(),
}));

vi.mock('../../../lib/market/market-data', () => ({ getMarketSnapshot: mocks.getSnapshot }));
vi.mock('../../../lib/auth/session', () => ({ getPulseSession: mocks.getSession }));
vi.mock('../../../lib/market/watchlist', () => ({
  getWatchlistSymbols: mocks.getWatchlist,
  addWatchlistSymbol: mocks.addWatchlist,
  removeWatchlistSymbol: mocks.removeWatchlist,
}));

import { GET as getMarket } from './market/route';
import { DELETE, PUT } from './watchlist/[symbol]/route';
import { GET as getWatchlist } from './watchlist/route';

const btcContext = { params: Promise.resolve({ symbol: 'btc' }) };

describe('API REST v1', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValue(session);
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

    const response = await getWatchlist();

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Autenticação obrigatória.' },
    });
    expect(mocks.getWatchlist).not.toHaveBeenCalled();
  });

  it('uses the authenticated user as the only watchlist scope', async () => {
    mocks.getWatchlist.mockResolvedValue(['BTC', 'ETH']);

    const response = await getWatchlist();

    expect(response.status).toBe(200);
    expect(mocks.getWatchlist).toHaveBeenCalledWith('user-1');
    await expect(response.json()).resolves.toEqual({
      data: { symbols: ['BTC', 'ETH'] },
      meta: { apiVersion: 'v1' },
    });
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
});
