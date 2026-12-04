/**
 * @arquivo  apps/web/src/app/dashboard/watchlist-actions.ts
 * @resumo   Altera a watchlist do titular da sessão atual e revalida o dashboard.
 * @porque   O cliente envia somente um símbolo; identidade e autorização vêm do Better Auth no servidor.
 * @modulo   M7 Mercado e dashboard
 */
'use server';

import { revalidatePath } from 'next/cache';
import { getPulseSession } from '../../lib/auth/session';
import { isKnownMarketSymbol } from '../../lib/market/symbols';
import { addWatchlistSymbol, removeWatchlistSymbol } from '../../lib/market/watchlist';

function validSymbol(formData: FormData): string | null {
  const symbol = formData.get('symbol');
  if (typeof symbol !== 'string') return null;
  return isKnownMarketSymbol(symbol) ? symbol : null;
}

export async function addWatchlistItemAction(formData: FormData): Promise<void> {
  const session = await getPulseSession();
  const symbol = validSymbol(formData);
  if (!session || !symbol) return;
  await addWatchlistSymbol(session.user.id, symbol);
  revalidatePath('/dashboard');
}

export async function removeWatchlistItemAction(formData: FormData): Promise<void> {
  const session = await getPulseSession();
  const symbol = validSymbol(formData);
  if (!session || !symbol) return;
  await removeWatchlistSymbol(session.user.id, symbol);
  revalidatePath('/dashboard');
}
