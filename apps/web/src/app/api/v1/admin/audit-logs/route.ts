/**
 * @arquivo  apps/web/src/app/api/v1/admin/audit-logs/route.ts
 * @resumo   Lista eventos mínimos de autenticação para administradores.
 * @porque   Investigação operacional precisa de rastreabilidade sem publicar detalhes livres ou segredos.
 * @modulo   M8 Camada de API
 */
import { adminAuditLogListQuerySchema } from '@pulse/validators';
import { decodeAdminCursor, listAdminAuditLogs } from '../../../../../lib/admin/admin';
import { apiError, apiJson } from '../../../../../lib/api/http';
import { isApiErrorResponse, requireApiSession } from '../../../../../lib/api/session';
import { hasRole } from '../../../../../lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  if (!hasRole(session.user.role, 'ADMIN'))
    return apiError(403, 'FORBIDDEN', 'Acesso exclusivo para administradores.');
  const url = new URL(request.url);
  const parsed = adminAuditLogListQuerySchema.safeParse({
    limit: url.searchParams.get('limit') ?? undefined,
    cursor: url.searchParams.get('cursor') ?? undefined,
    event: url.searchParams.get('event') ?? undefined,
  });
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Consulta de auditoria inválida.');
  const cursor = parsed.data.cursor ? decodeAdminCursor(parsed.data.cursor) : undefined;
  if (parsed.data.cursor && !cursor)
    return apiError(400, 'VALIDATION_ERROR', 'Cursor de auditoria inválido.');
  const page = await listAdminAuditLogs({
    limit: parsed.data.limit,
    ...(cursor ? { cursor } : {}),
    ...(parsed.data.event ? { event: parsed.data.event } : {}),
  });
  return apiJson(
    {
      data: {
        auditLogs: page.auditLogs.map((log) => ({
          ...log,
          createdAt: log.createdAt.toISOString(),
        })),
      },
      meta: { apiVersion: 'v1', nextCursor: page.nextCursor },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
