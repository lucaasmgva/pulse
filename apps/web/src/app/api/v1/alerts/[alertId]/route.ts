/**
 * @arquivo  apps/web/src/app/api/v1/alerts/[alertId]/route.ts
 * @resumo   Ativa, desativa ou remove um alerta pertencente ao titular autenticado.
 * @porque   A predicate de usuário impede alteração por enumeração de UUIDs.
 * @modulo   M8 Camada de API
 */
import { alertIdSchema, updateAlertSchema } from '@pulse/validators';
import { removeAlert, updateAlertActive } from '../../../../../lib/alerts/alerts';
import { apiError } from '../../../../../lib/api/http';
import { isApiErrorResponse as isInvalidRequest, readJson } from '../../../../../lib/api/request';
import { isApiErrorResponse, requireApiSession } from '../../../../../lib/api/session';

export const dynamic = 'force-dynamic';

interface RouteContext {
  readonly params: Promise<{ readonly alertId: string }>;
}

async function validAlertId(context: RouteContext): Promise<string | Response> {
  const parsed = alertIdSchema.safeParse((await context.params).alertId);
  return parsed.success ? parsed.data : apiError(404, 'NOT_FOUND', 'Alerta não encontrado.');
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const alertId = await validAlertId(context);
  if (alertId instanceof Response) return alertId;
  const body = await readJson(request);
  if (isInvalidRequest(body)) return body;
  const parsed = updateAlertSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Atualização de alerta inválida.');
  const updated = await updateAlertActive(session.user.id, alertId, parsed.data.active);
  if (!updated) return apiError(404, 'NOT_FOUND', 'Alerta não encontrado.');
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE(_: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const alertId = await validAlertId(context);
  if (alertId instanceof Response) return alertId;
  const removed = await removeAlert(session.user.id, alertId);
  if (!removed) return apiError(404, 'NOT_FOUND', 'Alerta não encontrado.');
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
