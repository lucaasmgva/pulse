/**
 * @arquivo  apps/web/src/app/api/v1/scenarios/route.ts
 * @resumo   Lista e cria documentos de simulação pertencentes à sessão.
 * @porque   Payloads estruturados e paginação estável evitam JSON arbitrário e coleções sem limite.
 * @modulo   M8 Camada de API
 */
import { createScenarioSchema, scenarioListQuerySchema } from '@pulse/validators';
import { apiError, apiJson } from '../../../../lib/api/http';
import { isApiErrorResponse as isInvalidRequest, readJson } from '../../../../lib/api/request';
import { isApiErrorResponse, requireApiSession } from '../../../../lib/api/session';
import { hasRole } from '../../../../lib/auth/rbac';
import { isKnownMarketSymbol } from '../../../../lib/market/symbols';
import {
  createScenario,
  decodeScenarioCursor,
  listScenarios,
} from '../../../../lib/scenarios/scenarios';

export const dynamic = 'force-dynamic';

function scenarioJson(scenario: {
  readonly id: string;
  readonly name: string;
  readonly payload: unknown;
  readonly published: boolean;
  readonly createdAt: Date;
}) {
  return { ...scenario, createdAt: scenario.createdAt.toISOString() };
}

function hasKnownSymbols(payload: {
  readonly allocations: readonly { readonly symbol: string }[];
}) {
  return payload.allocations.every((allocation) => isKnownMarketSymbol(allocation.symbol));
}

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const url = new URL(request.url);
  const parsed = scenarioListQuerySchema.safeParse({
    limit: url.searchParams.get('limit') ?? undefined,
    cursor: url.searchParams.get('cursor') ?? undefined,
  });
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Paginação de cenários inválida.');
  const cursor = parsed.data.cursor ? decodeScenarioCursor(parsed.data.cursor) : undefined;
  if (parsed.data.cursor && !cursor)
    return apiError(400, 'VALIDATION_ERROR', 'Cursor de cenários inválido.');
  const page = await listScenarios(session.user.id, {
    limit: parsed.data.limit,
    ...(cursor ? { cursor } : {}),
  });
  return apiJson(
    {
      data: { scenarios: page.scenarios.map(scenarioJson) },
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
  const parsed = createScenarioSchema.safeParse(body);
  if (!parsed.success || !hasKnownSymbols(parsed.data.payload)) {
    return apiError(400, 'VALIDATION_ERROR', 'Dados de cenário inválidos.');
  }
  if (parsed.data.published && !hasRole(session.user.role, 'PRO')) {
    return apiError(403, 'FORBIDDEN', 'Plano PRO ou ADMIN é obrigatório para publicar.');
  }
  const scenario = await createScenario(session.user.id, parsed.data);
  if (!scenario) return apiError(409, 'CONFLICT', 'Já existe um cenário com este nome.');
  return apiJson(
    { data: { scenario: scenarioJson(scenario) }, meta: { apiVersion: 'v1' } },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
