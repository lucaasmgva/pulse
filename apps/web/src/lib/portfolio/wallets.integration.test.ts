/**
 * @arquivo  apps/web/src/lib/portfolio/wallets.integration.test.ts
 * @resumo   Confirma constraints e isolamento de carteiras/posições no PostgreSQL real.
 * @porque   Upsert idempotente depende de índices aplicados, não só dos tipos Drizzle.
 * @modulo   M8 Camada de API
 */
import { randomUUID } from 'node:crypto';
import { createDatabaseConnection, users, wallets } from '@pulse/db';
import { eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createWallet,
  decodeWalletCursor,
  getWallet,
  listWallets,
  removeHolding,
  removeWallet,
  updateWallet,
  upsertHolding,
} from './wallets';

const databaseUrl = process.env.DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;
const firstEmail = `wallet-one-${randomUUID()}@pulse.local`;
const secondEmail = `wallet-two-${randomUUID()}@pulse.local`;

afterEach(async () => {
  if (!databaseUrl) return;
  const { close, db } = createDatabaseConnection(databaseUrl);
  try {
    await db.delete(users).where(eq(users.email, firstEmail));
    await db.delete(users).where(eq(users.email, secondEmail));
  } finally {
    await close();
  }
});

integration('wallet persistence', () => {
  it('enforces unique names, upserts holdings and isolates owners', async () => {
    const { close, db } = createDatabaseConnection(databaseUrl as string);
    try {
      const [first] = await db
        .insert(users)
        .values({ name: 'Wallet One', email: firstEmail })
        .returning({ id: users.id });
      const [second] = await db
        .insert(users)
        .values({ name: 'Wallet Two', email: secondEmail })
        .returning({ id: users.id });
      if (!first || !second) throw new Error('Não foi possível criar usuários de teste.');

      const wallet = await createWallet(first.id, { name: 'Principal', baseCurrency: 'USD' });
      const reserve = await createWallet(first.id, { name: 'Reserva', baseCurrency: 'USD' });
      expect(wallet).not.toBeNull();
      expect(reserve).not.toBeNull();
      expect(await createWallet(first.id, { name: 'Principal', baseCurrency: 'USD' })).toBeNull();
      expect(await listWallets(second.id, { limit: 20 })).toEqual({
        wallets: [],
        nextCursor: null,
      });

      const walletId = wallet?.id;
      const reserveId = reserve?.id;
      if (!walletId || !reserveId) throw new Error('Não foi possível criar carteira de teste.');
      await db
        .update(wallets)
        .set({ createdAt: sql`'2026-12-04T10:00:00Z'::timestamptz` })
        .where(eq(wallets.id, walletId));
      await db
        .update(wallets)
        .set({ createdAt: sql`'2026-12-04T11:00:00Z'::timestamptz` })
        .where(eq(wallets.id, reserveId));
      const firstPage = await listWallets(first.id, { limit: 1 });
      expect(firstPage.wallets.map((item) => item.id)).toEqual([walletId]);
      const cursor = decodeWalletCursor(firstPage.nextCursor ?? '');
      expect(cursor).not.toBeNull();
      if (!cursor) throw new Error('O cursor de carteiras deveria ser válido.');
      const secondPage = await listWallets(first.id, { limit: 1, cursor });
      expect(secondPage.wallets.map((item) => item.id)).toEqual([reserveId]);
      expect(secondPage.nextCursor).toBeNull();
      expect(
        await upsertHolding(first.id, walletId, 'BTC', { quantity: 1, averageCostUsd: 50000 }),
      ).toBe(true);
      expect(
        await upsertHolding(first.id, walletId, 'BTC', { quantity: 2, averageCostUsd: 45000 }),
      ).toBe(true);
      expect(
        await upsertHolding(second.id, walletId, 'ETH', { quantity: 1, averageCostUsd: 2000 }),
      ).toBe(false);
      await expect(getWallet(second.id, walletId)).resolves.toBeNull();
      await expect(getWallet(first.id, walletId)).resolves.toMatchObject({
        holdings: [{ symbol: 'BTC', quantity: 2, averageCostUsd: 45000 }],
      });
      expect(await removeHolding(second.id, walletId, 'BTC')).toBe(false);
      expect(await removeHolding(first.id, walletId, 'BTC')).toBe(true);
      await expect(getWallet(first.id, walletId)).resolves.toMatchObject({ holdings: [] });
      await expect(
        updateWallet(second.id, walletId, { name: 'Inválida', baseCurrency: 'USD' }),
      ).resolves.toBeNull();
      await expect(
        updateWallet(first.id, walletId, { name: 'Principal editada', baseCurrency: 'USD' }),
      ).resolves.toMatchObject({ name: 'Principal editada' });
      expect(await removeWallet(second.id, reserveId)).toBe(false);
      expect(await removeWallet(first.id, reserveId)).toBe(true);
    } finally {
      await close();
    }
  });
});
