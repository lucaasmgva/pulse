/** @arquivo apps/web/src/app/dashboard/market-actions.ts @resumo Atualiza deliberadamente a cotação pública e invalida o dashboard. @porque O usuário precisa poder ignorar o cache curto sem criar polling que exceda limites da API. @modulo M7 Mercado e dashboard */
'use server';

import { revalidatePath } from 'next/cache';
import { getMarketSnapshot } from '../../lib/market/market-data';

export interface RefreshMarketActionResult {
  readonly source: 'mock' | 'public-api';
}

export async function refreshMarketAction(): Promise<RefreshMarketActionResult> {
  const snapshot = await getMarketSnapshot({ forceRefresh: true });
  revalidatePath('/dashboard');
  return { source: snapshot.source };
}
