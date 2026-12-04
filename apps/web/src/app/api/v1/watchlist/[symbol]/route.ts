/**
 * @arquivo  apps/web/src/app/api/v1/watchlist/[symbol]/route.ts
 * @resumo   Cria ou remove de forma idempotente um símbolo da watchlist da sessão.
 * @porque   PUT/DELETE permitem repetição segura por clientes móveis e integrações instáveis.
 * @modulo   M8 Camada de API
 */
import { marketSymbolSchema } from '@pulse/validators';
import { apiError } from '../../../../../lib/api/http';
import { isApiErrorResponse, requireApiSession } from '../../../../../lib/api/session';
import { isKnownMarketSymbol } from '../../../../../lib/market/symbols';
import { addWatchlistSymbol, removeWatchlistSymbol } from '../../../../../lib/market/watchlist';

export const dynamic = 'force-dynamic';

interface RouteContext {
  readonly params: Promise<{ readonly symbol: string }>;
}

async function validSymbol(context: RouteContext): Promise<string | Response> {
  const parsed = marketSymbolSchema.safeParse((await context.params).symbol);
  if (!parsed.success || !isKnownMarketSymbol(parsed.data)) {
    return apiError(404, 'NOT_FOUND', 'Símbolo de mercado não encontrado.');
  }
  return parsed.data;
}

export async function PUT(_: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const symbol = await validSymbol(context);
  if (symbol instanceof Response) return symbol;
  await addWatchlistSymbol(session.user.id, symbol);
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE(_: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const symbol = await validSymbol(context);
  if (symbol instanceof Response) return symbol;
  await removeWatchlistSymbol(session.user.id, symbol);
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
