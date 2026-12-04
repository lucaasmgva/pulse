/**
 * @arquivo  apps/web/src/lib/api/request.ts
 * @resumo   Faz parsing defensivo de corpos JSON das rotas REST.
 * @porque   JSON ausente ou malformado é uma falha de entrada do cliente, não um erro interno.
 * @modulo   M8 Camada de API
 */
import { apiError } from './http';

export async function readJson(request: Request): Promise<unknown | Response> {
  try {
    return await request.json();
  } catch {
    return apiError(400, 'VALIDATION_ERROR', 'Corpo JSON válido é obrigatório.');
  }
}

export function isApiErrorResponse(value: unknown): value is Response {
  return value instanceof Response;
}
