/**
 * @arquivo  apps/web/src/app/api/v1/admin/users/route.ts
 * @resumo   Lista a projeção segura de usuários para administradores.
 * @porque   Contas precisam ser auditáveis sem expor credenciais, sessões ou provedores OAuth.
 * @modulo   M8 Camada de API
 */
import { adminUserListQuerySchema } from '@pulse/validators';
import { decodeAdminCursor, listAdminUsers } from '../../../../../lib/admin/admin';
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
  const parsed = adminUserListQuerySchema.safeParse({
    limit: url.searchParams.get('limit') ?? undefined,
    cursor: url.searchParams.get('cursor') ?? undefined,
    role: url.searchParams.get('role') ?? undefined,
  });
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Consulta de usuários inválida.');
  const cursor = parsed.data.cursor ? decodeAdminCursor(parsed.data.cursor) : undefined;
  if (parsed.data.cursor && !cursor)
    return apiError(400, 'VALIDATION_ERROR', 'Cursor de usuários inválido.');
  const page = await listAdminUsers({
    limit: parsed.data.limit,
    ...(cursor ? { cursor } : {}),
    ...(parsed.data.role ? { role: parsed.data.role } : {}),
  });
  return apiJson(
    {
      data: {
        users: page.users.map((user) => ({
          ...user,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        })),
      },
      meta: { apiVersion: 'v1', nextCursor: page.nextCursor },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
