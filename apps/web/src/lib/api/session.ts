/**
 * @arquivo  apps/web/src/lib/api/session.ts
 * @resumo   Converte a sessão Better Auth em resposta HTTP de autorização consistente.
 * @porque   Rotas API não devem repetir verificações de identidade de maneiras divergentes.
 * @modulo   M8 Camada de API
 */
import { getPulseSession, type PulseSession } from '../auth/session';
import { apiError } from './http';

export async function requireApiSession(): Promise<PulseSession | ReturnType<typeof apiError>> {
  const session = await getPulseSession();
  return session ?? apiError(401, 'UNAUTHORIZED', 'Autenticação obrigatória.');
}

export function isApiErrorResponse(value: PulseSession | Response): value is Response {
  return value instanceof Response;
}
