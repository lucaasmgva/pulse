/**
 * @arquivo  apps/web/src/app/api/v1/wallets/[walletId]/holdings/[symbol]/route.ts
 * @resumo   Faz upsert ou remoção idempotente de uma posição pertencente à carteira do titular.
 * @porque   Posições são simulações; não há integração de corretora nem execução de ordens.
 * @modulo   M8 Camada de API
 */
import { holdingSchema, marketSymbolSchema, walletIdSchema } from '@pulse/validators';
import { apiError } from '../../../../../../../lib/api/http';
import {
  isApiErrorResponse as isInvalidRequest,
  readJson,
} from '../../../../../../../lib/api/request';
import { isApiErrorResponse, requireApiSession } from '../../../../../../../lib/api/session';
import { isKnownMarketSymbol } from '../../../../../../../lib/market/symbols';
import { removeHolding, upsertHolding } from '../../../../../../../lib/portfolio/wallets';

export const dynamic = 'force-dynamic';

interface RouteContext {
  readonly params: Promise<{ readonly walletId: string; readonly symbol: string }>;
}

async function validParams(
  context: RouteContext,
): Promise<{ walletId: string; symbol: string } | Response> {
  const params = await context.params;
  const walletId = walletIdSchema.safeParse(params.walletId);
  const symbol = marketSymbolSchema.safeParse(params.symbol);
  if (!walletId.success || !symbol.success || !isKnownMarketSymbol(symbol.data)) {
    return apiError(404, 'NOT_FOUND', 'Carteira ou símbolo não encontrado.');
  }
  return { walletId: walletId.data, symbol: symbol.data };
}

export async function PUT(request: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const params = await validParams(context);
  if (params instanceof Response) return params;
  const body = await readJson(request);
  if (isInvalidRequest(body)) return body;
  const parsed = holdingSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dados de posição inválidos.');
  const updated = await upsertHolding(session.user.id, params.walletId, params.symbol, parsed.data);
  if (!updated) return apiError(404, 'NOT_FOUND', 'Carteira não encontrada.');
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE(_: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const params = await validParams(context);
  if (params instanceof Response) return params;
  const removed = await removeHolding(session.user.id, params.walletId, params.symbol);
  if (!removed) return apiError(404, 'NOT_FOUND', 'Carteira não encontrada.');
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
