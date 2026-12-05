/** @arquivo apps/web/src/lib/market/watchlist.integration.test.ts @resumo Garante persistência idempotente e isolamento por usuário da watchlist. @porque Uma watchlist nunca pode revelar símbolos de outra conta. @modulo M7 Mercado e dashboard */
import { randomUUID } from 'node:crypto';
import { createDatabaseConnection, users, watchlistItems } from '@pulse/db';
import { and, eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  addWatchlistSymbol,
  decodeWatchlistCursor,
  getWatchlistSymbols,
  listWatchlistItems,
  removeWatchlistSymbol,
} from './watchlist';

const databaseUrl = process.env.DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;
const userOneEmail = `watchlist-one-${randomUUID()}@pulse.local`;
const userTwoEmail = `watchlist-two-${randomUUID()}@pulse.local`;

afterEach(async () => {
  if (!databaseUrl) return;
  const { close, db } = createDatabaseConnection(databaseUrl);
  try {
    await db.delete(users).where(eq(users.email, userOneEmail));
    await db.delete(users).where(eq(users.email, userTwoEmail));
  } finally {
    await close();
  }
});

integration('watchlist persistence', () => {
  it('is idempotent and isolates symbols by user', async () => {
    const { close, db } = createDatabaseConnection(databaseUrl as string);
    try {
      const [userOne] = await db
        .insert(users)
        .values({ name: 'Watchlist One', email: userOneEmail })
        .returning({ id: users.id });
      const [userTwo] = await db
        .insert(users)
        .values({ name: 'Watchlist Two', email: userTwoEmail })
        .returning({ id: users.id });
      if (!userOne || !userTwo) throw new Error('Não foi possível criar usuários de teste.');

      await addWatchlistSymbol(userOne.id, 'BTC');
      await addWatchlistSymbol(userOne.id, 'BTC');
      await addWatchlistSymbol(userOne.id, 'ETH');
      await addWatchlistSymbol(userTwo.id, 'SOL');
      await db
        .update(watchlistItems)
        .set({ createdAt: sql`'2026-12-04T10:00:00Z'::timestamptz` })
        .where(and(eq(watchlistItems.userId, userOne.id), eq(watchlistItems.symbol, 'BTC')));
      await db
        .update(watchlistItems)
        .set({ createdAt: sql`'2026-12-04T11:00:00Z'::timestamptz` })
        .where(and(eq(watchlistItems.userId, userOne.id), eq(watchlistItems.symbol, 'ETH')));

      expect(await getWatchlistSymbols(userOne.id)).toEqual(['BTC', 'ETH']);
      expect(await getWatchlistSymbols(userTwo.id)).toEqual(['SOL']);
      const firstPage = await listWatchlistItems(userOne.id, { limit: 1 });
      expect(firstPage.symbols).toEqual(['BTC']);
      const cursor = decodeWatchlistCursor(firstPage.nextCursor ?? '');
      expect(cursor).not.toBeNull();
      if (!cursor) throw new Error('O cursor da watchlist deveria ser válido.');
      const secondPage = await listWatchlistItems(userOne.id, { limit: 1, cursor });
      expect(secondPage.symbols).toEqual(['ETH']);
      expect(secondPage.nextCursor).toBeNull();

      await removeWatchlistSymbol(userOne.id, 'BTC');
      expect(await getWatchlistSymbols(userOne.id)).toEqual(['ETH']);
      expect(await getWatchlistSymbols(userTwo.id)).toEqual(['SOL']);
    } finally {
      await close();
    }
  });
});
