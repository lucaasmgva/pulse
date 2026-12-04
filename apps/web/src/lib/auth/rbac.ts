/**
 * @arquivo  apps/web/src/lib/auth/rbac.ts
 * @resumo   Encapsula regras de acesso por papel em funções puras e testáveis.
 * @porque   Comparações espalhadas por páginas tornam permissões impossíveis de auditar.
 * @modulo   M6 Formulários e segurança
 */
import type { Role } from '@pulse/validators';

const rank: Record<Role, number> = { USER: 0, PRO: 1, ADMIN: 2 };
export function hasRole(role: Role, minimum: Role): boolean {
  return rank[role] >= rank[minimum];
}
