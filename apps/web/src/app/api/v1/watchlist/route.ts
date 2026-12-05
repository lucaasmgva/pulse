/**
 * @arquivo  apps/web/src/app/api/v1/watchlist/route.ts
 * @resumo   Lista a watchlist pertencente exclusivamente à sessão autenticada.
 * @porque   O userId não é aceito da URL/corpo e não pode ser escolhido pelo cliente.
 * @modulo   M8 Camada de API
 */
import { watchlistListQuerySchema } from '@pulse/validators';
import { apiError, apiJson } from '../../../../lib/api/http';
import { isApiErrorResponse, requireApiSession } from '../../../../lib/api/session';
import { decodeWatchlistCursor, listWatchlistItems } from '../../../../lib/market/watchlist';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const url = new URL(request.url);
  const parsed = watchlistListQuerySchema.safeParse({
    limit: url.searchParams.get('limit') ?? undefined,
    cursor: url.searchParams.get('cursor') ?? undefined,
  });
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Paginação da watchlist inválida.');
  const cursor = parsed.data.cursor ? decodeWatchlistCursor(parsed.data.cursor) : undefined;
  if (parsed.data.cursor && !cursor)
    return apiError(400, 'VALIDATION_ERROR', 'Cursor da watchlist inválido.');
  const page = await listWatchlistItems(session.user.id, {
    limit: parsed.data.limit,
    ...(cursor ? { cursor } : {}),
  });
  return apiJson(
    { data: { symbols: page.symbols }, meta: { apiVersion: 'v1', nextCursor: page.nextCursor } },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
