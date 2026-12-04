/**
 * @arquivo  apps/web/src/app/api/v1/scenarios/[scenarioId]/route.ts
 * @resumo   Lê, substitui ou remove um cenário do titular autenticado.
 * @porque   PUT expressa substituição integral do documento e mantém autorização auditável.
 * @modulo   M8 Camada de API
 */
import { scenarioIdSchema, updateScenarioSchema } from '@pulse/validators';
import { apiError, apiJson } from '../../../../../lib/api/http';
import { isApiErrorResponse as isInvalidRequest, readJson } from '../../../../../lib/api/request';
import { isApiErrorResponse, requireApiSession } from '../../../../../lib/api/session';
import { hasRole } from '../../../../../lib/auth/rbac';
import { isKnownMarketSymbol } from '../../../../../lib/market/symbols';
import {
  getScenario,
  removeScenario,
  updateScenario,
} from '../../../../../lib/scenarios/scenarios';

export const dynamic = 'force-dynamic';

interface RouteContext {
  readonly params: Promise<{ readonly scenarioId: string }>;
}

async function validScenarioId(context: RouteContext): Promise<string | Response> {
  const parsed = scenarioIdSchema.safeParse((await context.params).scenarioId);
  return parsed.success ? parsed.data : apiError(404, 'NOT_FOUND', 'Cenário não encontrado.');
}

export async function GET(_: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const scenarioId = await validScenarioId(context);
  if (scenarioId instanceof Response) return scenarioId;
  const scenario = await getScenario(session.user.id, scenarioId);
  if (!scenario) return apiError(404, 'NOT_FOUND', 'Cenário não encontrado.');
  return apiJson(
    {
      data: { scenario: { ...scenario, createdAt: scenario.createdAt.toISOString() } },
      meta: { apiVersion: 'v1' },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function PUT(request: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const scenarioId = await validScenarioId(context);
  if (scenarioId instanceof Response) return scenarioId;
  const body = await readJson(request);
  if (isInvalidRequest(body)) return body;
  const parsed = updateScenarioSchema.safeParse(body);
  if (
    !parsed.success ||
    !parsed.data.payload.allocations.every((allocation) => isKnownMarketSymbol(allocation.symbol))
  ) {
    return apiError(400, 'VALIDATION_ERROR', 'Dados de cenário inválidos.');
  }
  if (parsed.data.published && !hasRole(session.user.role, 'PRO')) {
    return apiError(403, 'FORBIDDEN', 'Plano PRO ou ADMIN é obrigatório para publicar.');
  }
  const result = await updateScenario(session.user.id, scenarioId, parsed.data);
  if (result === 'not-found') return apiError(404, 'NOT_FOUND', 'Cenário não encontrado.');
  if (result === 'conflict')
    return apiError(409, 'CONFLICT', 'Já existe um cenário com este nome.');
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE(_: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const scenarioId = await validScenarioId(context);
  if (scenarioId instanceof Response) return scenarioId;
  const removed = await removeScenario(session.user.id, scenarioId);
  if (!removed) return apiError(404, 'NOT_FOUND', 'Cenário não encontrado.');
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
