/**
 * @arquivo  apps/web/src/lib/portfolio/wallets.ts
 * @resumo   Encapsula persistência de carteiras e posições isoladas por titular.
 * @porque   A autorização precisa integrar as predicates SQL; checar posse só no handler é frágil.
 * @modulo   M8 Camada de API
 */
import { createDatabaseConnection, holdings, wallets } from '@pulse/db';
import type { CreateWalletInput, HoldingInput, UpdateWalletInput } from '@pulse/validators';
import { and, asc, eq, gt, or } from 'drizzle-orm';

const localDatabaseUrl = 'postgresql://pulse:pulse_local_only@localhost:5432/pulse';

function openDatabase() {
  return createDatabaseConnection(process.env.DATABASE_URL ?? localDatabaseUrl);
}

export interface WalletRecord {
  readonly id: string;
  readonly name: string;
  readonly baseCurrency: string;
  readonly createdAt: Date;
}

export interface HoldingRecord {
  readonly symbol: string;
  readonly quantity: number;
  readonly averageCostUsd: number;
}

export interface WalletDetail extends WalletRecord {
  readonly holdings: readonly HoldingRecord[];
}

interface WalletCursor {
  readonly createdAt: string;
  readonly id: string;
}

function encodeWalletCursor(wallet: WalletRecord): string {
  return Buffer.from(
    JSON.stringify({ createdAt: wallet.createdAt.toISOString(), id: wallet.id }),
  ).toString('base64url');
}

export function decodeWalletCursor(cursor: string): WalletCursor | null {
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

export async function listWallets(
  userId: string,
  options: { readonly limit: number; readonly cursor?: WalletCursor },
) {
  const { close, db } = openDatabase();
  try {
    const cursorDate = options.cursor ? new Date(options.cursor.createdAt) : undefined;
    const pagination =
      cursorDate && options.cursor
        ? or(
            gt(wallets.createdAt, cursorDate),
            and(eq(wallets.createdAt, cursorDate), gt(wallets.id, options.cursor.id)),
          )
        : undefined;
    const rows = await db
      .select({
        id: wallets.id,
        name: wallets.name,
        baseCurrency: wallets.baseCurrency,
        createdAt: wallets.createdAt,
      })
      .from(wallets)
      .where(pagination ? and(eq(wallets.userId, userId), pagination) : eq(wallets.userId, userId))
      .orderBy(asc(wallets.createdAt), asc(wallets.id))
      .limit(options.limit + 1);
    const pageWallets = rows.slice(0, options.limit);
    return {
      wallets: pageWallets,
      nextCursor:
        rows.length > options.limit
          ? encodeWalletCursor(pageWallets[pageWallets.length - 1] as WalletRecord)
          : null,
    };
  } finally {
    await close();
  }
}

export async function createWallet(
  userId: string,
  input: CreateWalletInput,
): Promise<WalletRecord | null> {
  const { close, db } = openDatabase();
  try {
    const [wallet] = await db
      .insert(wallets)
      .values({ userId, name: input.name, baseCurrency: input.baseCurrency })
      .onConflictDoNothing({ target: [wallets.userId, wallets.name] })
      .returning({
        id: wallets.id,
        name: wallets.name,
        baseCurrency: wallets.baseCurrency,
        createdAt: wallets.createdAt,
      });
    return wallet ?? null;
  } finally {
    await close();
  }
}

export async function updateWallet(
  userId: string,
  walletId: string,
  input: UpdateWalletInput,
): Promise<WalletRecord | null> {
  const { close, db } = openDatabase();
  try {
    const [wallet] = await db
      .update(wallets)
      .set({ name: input.name, baseCurrency: input.baseCurrency })
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId)))
      .returning({
        id: wallets.id,
        name: wallets.name,
        baseCurrency: wallets.baseCurrency,
        createdAt: wallets.createdAt,
      });
    return wallet ?? null;
  } finally {
    await close();
  }
}

export async function removeWallet(userId: string, walletId: string): Promise<boolean> {
  const { close, db } = openDatabase();
  try {
    const removed = await db
      .delete(wallets)
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId)))
      .returning({ id: wallets.id });
    return removed.length === 1;
  } finally {
    await close();
  }
}

export async function getWallet(userId: string, walletId: string): Promise<WalletDetail | null> {
  const { close, db } = openDatabase();
  try {
    const [wallet] = await db
      .select({
        id: wallets.id,
        name: wallets.name,
        baseCurrency: wallets.baseCurrency,
        createdAt: wallets.createdAt,
      })
      .from(wallets)
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId)));
    if (!wallet) return null;
    const walletHoldings = await db
      .select({
        symbol: holdings.symbol,
        quantity: holdings.quantity,
        averageCostUsd: holdings.averageCostUsd,
      })
      .from(holdings)
      .where(eq(holdings.walletId, wallet.id))
      .orderBy(asc(holdings.symbol));
    return { ...wallet, holdings: walletHoldings };
  } finally {
    await close();
  }
}

export async function upsertHolding(
  userId: string,
  walletId: string,
  symbol: string,
  input: HoldingInput,
): Promise<boolean> {
  const { close, db } = openDatabase();
  try {
    const [wallet] = await db
      .select({ id: wallets.id })
      .from(wallets)
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId)));
    if (!wallet) return false;
    await db
      .insert(holdings)
      .values({
        walletId: wallet.id,
        symbol,
        quantity: input.quantity,
        averageCostUsd: input.averageCostUsd,
      })
      .onConflictDoUpdate({
        target: [holdings.walletId, holdings.symbol],
        set: { quantity: input.quantity, averageCostUsd: input.averageCostUsd },
      });
    return true;
  } finally {
    await close();
  }
}

export async function removeHolding(
  userId: string,
  walletId: string,
  symbol: string,
): Promise<boolean> {
  const { close, db } = openDatabase();
  try {
    const [wallet] = await db
      .select({ id: wallets.id })
      .from(wallets)
      .where(and(eq(wallets.id, walletId), eq(wallets.userId, userId)));
    if (!wallet) return false;
    await db
      .delete(holdings)
      .where(and(eq(holdings.walletId, wallet.id), eq(holdings.symbol, symbol)));
    return true;
  } finally {
    await close();
  }
}
