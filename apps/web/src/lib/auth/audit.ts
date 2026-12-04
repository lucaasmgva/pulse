/**
 * @arquivo  apps/web/src/lib/auth/audit.ts
 * @resumo   Registra eventos mínimos de autenticação sem reter credenciais ou tokens.
 * @porque   Segurança operacional exige rastreabilidade, mas logs não podem virar armazenamento de segredos.
 * @modulo   M6 Formulários e segurança
 */
import { authAuditLogs, createDatabaseConnection } from '@pulse/db';

const localDatabaseUrl = 'postgresql://pulse:pulse_local_only@localhost:5432/pulse';

export async function auditAuth(
  event: string,
  values: { readonly email?: string; readonly userId?: string },
): Promise<void> {
  const { close, db } = createDatabaseConnection(process.env.DATABASE_URL ?? localDatabaseUrl);
  try {
    await db.insert(authAuditLogs).values({ event, email: values.email, userId: values.userId });
  } finally {
    await close();
  }
}
