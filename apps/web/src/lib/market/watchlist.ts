/**
 * @arquivo  apps/web/src/lib/market/watchlist.ts
 * @resumo   Encapsula persistência de símbolos acompanhados por usuário.
 * @porque   Consultas sempre recebem userId explícito para evitar vazamento entre contas.
 * @modulo   M7 Mercado e dashboard
 */
import { createDatabaseConnection, watchlistItems } from '@pulse/db';
import { and, asc, eq, gt, or } from 'drizzle-orm';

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
      .orderBy(asc(watchlistItems.createdAt), asc(watchlistItems.id));
    return rows.map((row) => row.symbol);
  } finally {
    await close();
  }
}

interface WatchlistCursor {
  readonly createdAt: string;
  readonly id: string;
}

interface WatchlistItemRecord {
  readonly id: string;
  readonly symbol: string;
  readonly createdAt: Date;
}

function encodeWatchlistCursor(item: WatchlistItemRecord): string {
  return Buffer.from(
    JSON.stringify({ createdAt: item.createdAt.toISOString(), id: item.id }),
  ).toString('base64url');
}

export function decodeWatchlistCursor(cursor: string): WatchlistCursor | null {
  try {
    const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as unknown;
    if (!value || typeof value !== 'object') return null;
    const candidate = value as Record<string, unknown>;
    if (typeof candidate.createdAt !== 'string' || Number.isNaN(Date.parse(candidate.createdAt)))
      return null;
    if (
      typeof candidate.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        candidate.id,
      )
    )
      return null;
    return { createdAt: candidate.createdAt, id: candidate.id };
  } catch {
    return null;
  }
}

export async function listWatchlistItems(
  userId: string,
  options: { readonly limit: number; readonly cursor?: WatchlistCursor },
) {
  const { close, db } = openDatabase();
  try {
    const cursorDate = options.cursor ? new Date(options.cursor.createdAt) : undefined;
    const pagination =
      cursorDate && options.cursor
        ? or(
            gt(watchlistItems.createdAt, cursorDate),
            and(eq(watchlistItems.createdAt, cursorDate), gt(watchlistItems.id, options.cursor.id)),
          )
        : undefined;
    const rows = await db
      .select({
        id: watchlistItems.id,
        symbol: watchlistItems.symbol,
        createdAt: watchlistItems.createdAt,
      })
      .from(watchlistItems)
      .where(
        pagination
          ? and(eq(watchlistItems.userId, userId), pagination)
          : eq(watchlistItems.userId, userId),
      )
      .orderBy(asc(watchlistItems.createdAt), asc(watchlistItems.id))
      .limit(options.limit + 1);
    const pageItems = rows.slice(0, options.limit);
    return {
      symbols: pageItems.map((item) => item.symbol),
      nextCursor:
        rows.length > options.limit
          ? encodeWatchlistCursor(pageItems[pageItems.length - 1] as WatchlistItemRecord)
          : null,
    };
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
