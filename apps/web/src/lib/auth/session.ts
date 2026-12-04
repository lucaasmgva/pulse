/**
 * @arquivo  apps/web/src/lib/auth/session.ts
 * @resumo   Traduz a sessão oficial Better Auth para o contrato de autorização do Pulse.
 * @porque   RSCs e Server Actions precisam consultar a mesma sessão usada por senha e OAuth.
 * @modulo   M6 Formulários e segurança
 */
import type { Role } from '@pulse/validators';
import { headers } from 'next/headers';
import { auth } from './better-auth';

export interface PulseSession {
  readonly session: { readonly id: string; readonly token: string; readonly expiresAt: Date };
  readonly user: {
    readonly id: string;
    readonly name: string;
    readonly email: string;
    readonly role: Role;
  };
}

export async function getPulseSession(): Promise<PulseSession | null> {
  const result = await auth.api.getSession({ headers: await headers() });
  if (!result) return null;
  return {
    session: result.session,
    user: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      role: result.user.role as Role,
    },
  };
}
