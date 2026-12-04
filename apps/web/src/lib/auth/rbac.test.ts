/** @arquivo apps/web/src/lib/auth/rbac.test.ts @resumo Testa a hierarquia RBAC. @porque Papéis são uma fronteira de segurança. @modulo M6 Formulários e segurança */
import { describe, expect, it } from 'vitest';
import { hasRole } from './rbac';

describe('hasRole', () => {
  it('does not elevate a user and lets admin access every lower role', () => {
    expect(hasRole('USER', 'PRO')).toBe(false);
    expect(hasRole('ADMIN', 'PRO')).toBe(true);
  });
});
