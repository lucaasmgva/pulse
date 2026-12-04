/**
 * @arquivo  apps/web/src/app/api/v1/alerts/route.ts
 * @resumo   Lista por cursor e cria alertas de preço pertencentes à sessão.
 * @porque   Coleções mutáveis precisam de paginação estável e identidade derivada do servidor.
 * @modulo   M8 Camada de API
 */
import { alertListQuerySchema, createAlertSchema } from '@pulse/validators';
import { createAlert, decodeAlertCursor, listAlerts } from '../../../../lib/alerts/alerts';
import { apiError, apiJson } from '../../../../lib/api/http';
import { isApiErrorResponse as isInvalidRequest, readJson } from '../../../../lib/api/request';
import { isApiErrorResponse, requireApiSession } from '../../../../lib/api/session';
import { isKnownMarketSymbol } from '../../../../lib/market/symbols';

export const dynamic = 'force-dynamic';

function alertJson(alert: {
  readonly id: string;
  readonly symbol: string;
  readonly condition: string;
  readonly threshold: number;
  readonly active: boolean;
  readonly createdAt: Date;
}) {
  return { ...alert, createdAt: alert.createdAt.toISOString() };
}

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const url = new URL(request.url);
  const parsed = alertListQuerySchema.safeParse({
    limit: url.searchParams.get('limit') ?? undefined,
    cursor: url.searchParams.get('cursor') ?? undefined,
  });
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Paginação de alertas inválida.');
  const cursor = parsed.data.cursor ? decodeAlertCursor(parsed.data.cursor) : undefined;
  if (parsed.data.cursor && !cursor)
    return apiError(400, 'VALIDATION_ERROR', 'Cursor de alertas inválido.');
  const page = await listAlerts(session.user.id, {
    limit: parsed.data.limit,
    ...(cursor ? { cursor } : {}),
  });
  return apiJson(
    {
      data: { alerts: page.alerts.map(alertJson) },
      meta: { apiVersion: 'v1', nextCursor: page.nextCursor },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const body = await readJson(request);
  if (isInvalidRequest(body)) return body;
  const parsed = createAlertSchema.safeParse(body);
  if (!parsed.success || !isKnownMarketSymbol(parsed.data.symbol)) {
    return apiError(400, 'VALIDATION_ERROR', 'Dados de alerta inválidos.');
  }
  const alert = await createAlert(session.user.id, parsed.data);
  return apiJson(
    { data: { alert: alertJson(alert) }, meta: { apiVersion: 'v1' } },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
