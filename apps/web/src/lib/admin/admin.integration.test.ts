/**
 * @arquivo  apps/web/src/lib/admin/admin.integration.test.ts
 * @resumo   Verifica paginação e projeções seguras das coleções administrativas no PostgreSQL.
 * @porque   Filtros globais e ausência de campos sensíveis precisam ser provados além dos mocks HTTP.
 * @modulo   M8 Camada de API
 */
import { randomUUID } from 'node:crypto';
import { authAuditLogs, createDatabaseConnection, users } from '@pulse/db';
import { eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { decodeAdminCursor, listAdminAuditLogs, listAdminUsers } from './admin';

const databaseUrl = process.env.DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;
const firstEmail = `admin-api-one-${randomUUID()}@pulse.local`;
const secondEmail = `admin-api-two-${randomUUID()}@pulse.local`;

afterEach(async () => {
  if (!databaseUrl) return;
  const { close, db } = createDatabaseConnection(databaseUrl);
  try {
    await db.delete(authAuditLogs).where(eq(authAuditLogs.email, firstEmail));
    await db.delete(authAuditLogs).where(eq(authAuditLogs.email, secondEmail));
    await db.delete(users).where(eq(users.email, firstEmail));
    await db.delete(users).where(eq(users.email, secondEmail));
  } finally {
    await close();
  }
});

integration('admin persistence', () => {
  it('paginates users, filters roles and projects audit logs without detail', async () => {
    const { close, db } = createDatabaseConnection(databaseUrl as string);
    try {
      const [oldest] = await db
        .insert(users)
        .values({ name: 'Admin API One', email: firstEmail, role: 'ADMIN', emailVerified: true })
        .returning({ id: users.id });
      const [newest] = await db
        .insert(users)
        .values({ name: 'Admin API Two', email: secondEmail, role: 'USER' })
        .returning({ id: users.id });
      if (!oldest || !newest) throw new Error('Não foi possível criar usuários administrativos.');
      await db
        .update(users)
        .set({ createdAt: sql`'2098-12-04T10:00:00Z'::timestamptz` })
        .where(eq(users.id, oldest.id));
      await db
        .update(users)
        .set({ createdAt: sql`'2099-12-04T11:00:00Z'::timestamptz` })
        .where(eq(users.id, newest.id));

      const firstPage = await listAdminUsers({ limit: 1 });
      expect(firstPage.users[0]?.id).toBe(newest.id);
      const cursor = decodeAdminCursor(firstPage.nextCursor ?? '');
      expect(cursor).not.toBeNull();
      if (!cursor) throw new Error('O cursor administrativo deveria ser válido.');
      const secondPage = await listAdminUsers({ limit: 1, cursor });
      expect(secondPage.users.some((user) => user.id === oldest.id)).toBe(true);
      const admins = await listAdminUsers({ limit: 100, role: 'ADMIN' });
      expect(admins.users.some((user) => user.id === oldest.id)).toBe(true);
      expect(admins.users.some((user) => user.id === newest.id)).toBe(false);

      await db.insert(authAuditLogs).values([
        {
          userId: oldest.id,
          email: firstEmail,
          event: 'SIGN_IN_FAILURE',
          detail: { attemptedPassword: 'must-never-be-returned' },
          createdAt: new Date('2026-12-04T12:00:00.000Z'),
        },
        {
          userId: newest.id,
          email: secondEmail,
          event: 'SIGN_IN_SUCCESS',
          detail: { token: 'must-never-be-returned' },
          createdAt: new Date('2026-12-04T13:00:00.000Z'),
        },
      ]);
      const failures = await listAdminAuditLogs({ limit: 10, event: 'SIGN_IN_FAILURE' });
      expect(failures.auditLogs.every((log) => log.event === 'SIGN_IN_FAILURE')).toBe(true);
      const ownFailure = failures.auditLogs.find((log) => log.email === firstEmail);
      expect(ownFailure).toMatchObject({ email: firstEmail, event: 'SIGN_IN_FAILURE' });
      expect(ownFailure).not.toHaveProperty('detail');
    } finally {
      await close();
    }
  });
});
