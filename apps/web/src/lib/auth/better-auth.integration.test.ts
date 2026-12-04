/**
 * @arquivo  apps/web/src/lib/auth/better-auth.integration.test.ts
 * @resumo   Verifica credenciais e sessão persistidas pela fonte oficial Better Auth.
 * @porque   Cadastro, login e logout não podem continuar dependentes do adaptador legado removido.
 * @modulo   M6 Formulários e segurança
 */
import { randomUUID } from 'node:crypto';
import {
  accounts,
  authAuditLogs,
  createDatabaseConnection,
  sessions,
  users,
  verifications,
} from '@pulse/db';
import { and, desc, eq, like } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { auth } from './better-auth';

const databaseUrl = process.env.DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;
const email = `better-auth-${randomUUID()}@pulse.local`;
const password = 'senha-segura-123';

function sessionHeaders(setCookie: string): Headers {
  const cookie = setCookie.split(';', 1)[0];
  if (!cookie) throw new Error('Better Auth não retornou o cookie de sessão.');
  return new Headers({ cookie, origin: 'http://localhost:3000' });
}

afterEach(async () => {
  if (!databaseUrl) return;
  const { close, db } = createDatabaseConnection(databaseUrl);
  try {
    await db.delete(users).where(eq(users.email, email));
  } finally {
    await close();
  }
});

integration('Better Auth', () => {
  it('persists credentials, resets a password and revokes active sessions', async () => {
    const created = await auth.api.signUpEmail({
      body: { name: 'Pulse Better Auth', email, password },
    });
    expect(created.user.email).toBe(email);
    expect(created.token).toBeTruthy();

    const { close, db } = createDatabaseConnection(databaseUrl as string);
    try {
      const [storedAccount] = await db
        .select()
        .from(accounts)
        .where(and(eq(accounts.userId, created.user.id), eq(accounts.providerId, 'credential')));
      expect(storedAccount?.password).toMatch(/^\$2[aby]\$/);
      expect(storedAccount?.password).not.toBe(password);

      const signedIn = await auth.api.signInEmail({
        body: { email, password },
        returnHeaders: true,
      });
      expect(signedIn.response?.user.role).toBe('USER');
      const headers = sessionHeaders(signedIn.headers.get('set-cookie') ?? '');
      expect((await auth.api.getSession({ headers }))?.user.email).toBe(email);

      await auth.api.signOut({ headers });
      expect(await auth.api.getSession({ headers })).toBeNull();
      const signedInToken = signedIn.response?.token;
      expect(signedInToken).toBeTruthy();
      expect(
        await db
          .select()
          .from(sessions)
          .where(eq(sessions.token, signedInToken ?? 'missing-token')),
      ).toHaveLength(0);

      await auth.api.requestPasswordReset({
        body: { email, redirectTo: 'http://localhost:3000/reset-password' },
        headers: new Headers({ origin: 'http://localhost:3000' }),
      });
      const [verification] = await db
        .select()
        .from(verifications)
        .where(like(verifications.identifier, 'reset-password:%'))
        .orderBy(desc(verifications.createdAt));
      const token = verification?.identifier.replace('reset-password:', '');
      expect(token).toBeTruthy();

      await auth.api.resetPassword({ body: { newPassword: 'senha-nova-456', token } });
      expect(
        await db.select().from(sessions).where(eq(sessions.userId, created.user.id)),
      ).toHaveLength(0);
      await expect(auth.api.signInEmail({ body: { email, password } })).rejects.toThrow();
      await expect(
        auth.api.signInEmail({ body: { email, password: 'senha-nova-456' } }),
      ).resolves.toMatchObject({
        user: { email },
      });
      const auditEvents = await db
        .select({ event: authAuditLogs.event })
        .from(authAuditLogs)
        .where(eq(authAuditLogs.email, email));
      expect(auditEvents.map((entry) => entry.event)).toEqual(
        expect.arrayContaining(['SIGN_UP', 'PASSWORD_RESET_REQUESTED', 'PASSWORD_RESET_COMPLETED']),
      );
    } finally {
      await close();
    }
  });
});
