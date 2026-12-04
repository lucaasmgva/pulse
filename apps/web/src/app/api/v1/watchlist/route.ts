/**
 * @arquivo  apps/web/src/app/api/v1/watchlist/route.ts
 * @resumo   Lista a watchlist pertencente exclusivamente à sessão autenticada.
 * @porque   O userId não é aceito da URL/corpo e não pode ser escolhido pelo cliente.
 * @modulo   M8 Camada de API
 */
import { apiJson } from '../../../../lib/api/http';
import { isApiErrorResponse, requireApiSession } from '../../../../lib/api/session';
import { getWatchlistSymbols } from '../../../../lib/market/watchlist';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const symbols = await getWatchlistSymbols(session.user.id);
  return apiJson(
    { data: { symbols }, meta: { apiVersion: 'v1' } },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
