/**
 * @arquivo  apps/web/src/lib/market/watchlist.ts
 * @resumo   Encapsula persistência de símbolos acompanhados por usuário.
 * @porque   Consultas sempre recebem userId explícito para evitar vazamento entre contas.
 * @modulo   M7 Mercado e dashboard
 */
import { createDatabaseConnection, watchlistItems } from '@pulse/db';
import { and, asc, eq } from 'drizzle-orm';

const localDatabaseUrl = 'postgresql://pulse:pulse_local_only@localhost:5432/pulse';

function openDatabase() {
  return createDatabaseConnection(process.env.DATABASE_URL ?? localDatabaseUrl);
}

export async function getWatchlistSymbols(userId: string): Promise<readonly string[]> {
  const { close, db } = openDatabase();
  try {
    const rows = await db
      .select({ symbol: watchlistItems.symbol })
      .from(watchlistItems)
      .where(eq(watchlistItems.userId, userId))
      .orderBy(asc(watchlistItems.createdAt));
    return rows.map((row) => row.symbol);
  } finally {
    await close();
  }
}

export async function addWatchlistSymbol(userId: string, symbol: string): Promise<void> {
  const { close, db } = openDatabase();
  try {
    await db.insert(watchlistItems).values({ userId, symbol }).onConflictDoNothing();
  } finally {
    await close();
  }
}

export async function removeWatchlistSymbol(userId: string, symbol: string): Promise<void> {
  const { close, db } = openDatabase();
  try {
    await db
      .delete(watchlistItems)
      .where(and(eq(watchlistItems.userId, userId), eq(watchlistItems.symbol, symbol)));
  } finally {
    await close();
  }
}
