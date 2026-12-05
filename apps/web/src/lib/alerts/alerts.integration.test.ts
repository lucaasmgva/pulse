/**
 * @arquivo  apps/web/src/lib/alerts/alerts.integration.test.ts
 * @resumo   Verifica cursor, mutações e isolamento dos alertas no PostgreSQL real.
 * @porque   Paginação estável e ownership precisam ser garantidos além dos mocks HTTP.
 * @modulo   M8 Camada de API
 */
import { randomUUID } from 'node:crypto';
import { alerts, createDatabaseConnection, users } from '@pulse/db';
import { eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createAlert,
  decodeAlertCursor,
  dispatchNotificationOutbox,
  evaluateAlertTick,
  listAlertEvents,
  listAlerts,
  listNotificationOutbox,
  removeAlert,
  updateAlert,
} from './alerts';

const databaseUrl = process.env.DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;
const firstEmail = `alerts-one-${randomUUID()}@pulse.local`;
const secondEmail = `alerts-two-${randomUUID()}@pulse.local`;

afterEach(async () => {
  if (!databaseUrl) return;
  const { close, db } = createDatabaseConnection(databaseUrl);
  try {
    await db.delete(users).where(eq(users.email, firstEmail));
    await db.delete(users).where(eq(users.email, secondEmail));
  } finally {
    await close();
  }
});

integration('alert persistence', () => {
  it('paginates by stable cursor and isolates mutations by owner', async () => {
    const { close, db } = createDatabaseConnection(databaseUrl as string);
    try {
      const [first] = await db
        .insert(users)
        .values({ name: 'Alerts One', email: firstEmail })
        .returning({ id: users.id });
      const [second] = await db
        .insert(users)
        .values({ name: 'Alerts Two', email: secondEmail })
        .returning({ id: users.id });
      if (!first || !second) throw new Error('Não foi possível criar usuários de teste.');

      const oldest = await createAlert(first.id, {
        symbol: 'BTC',
        condition: 'BELOW',
        threshold: 40000,
      });
      const newest = await createAlert(first.id, {
        symbol: 'ETH',
        condition: 'ABOVE',
        threshold: 3000,
      });
      await createAlert(second.id, { symbol: 'SOL', condition: 'ABOVE', threshold: 200 });
      await db
        .update(alerts)
        .set({ createdAt: sql`'2026-12-04T10:00:00Z'::timestamptz` })
        .where(eq(alerts.id, oldest.id));
      await db
        .update(alerts)
        .set({ createdAt: sql`'2026-12-04T11:00:00Z'::timestamptz` })
        .where(eq(alerts.id, newest.id));

      const firstPage = await listAlerts(first.id, { limit: 1 });
      expect(firstPage.alerts.map((alert) => alert.id)).toEqual([newest.id]);
      expect(firstPage.nextCursor).toBeTruthy();
      const cursor = decodeAlertCursor(firstPage.nextCursor ?? '');
      expect(cursor).not.toBeNull();
      if (!cursor) throw new Error('O cursor da primeira página deveria ser válido.');
      const secondPage = await listAlerts(first.id, { limit: 1, cursor });
      expect(secondPage.alerts.map((alert) => alert.id)).toEqual([oldest.id]);
      expect(secondPage.nextCursor).toBeNull();

      expect(
        await updateAlert(second.id, newest.id, {
          symbol: 'ETH',
          condition: 'ABOVE',
          threshold: 3000,
          active: false,
        }),
      ).toBe(false);
      expect(
        await updateAlert(first.id, newest.id, {
          symbol: 'ETH',
          condition: 'ABOVE',
          threshold: 3000,
          active: true,
        }),
      ).toBe(true);
      await expect(
        evaluateAlertTick(first.id, 'ETH', 2900, new Date('2026-12-04T12:00:00Z')),
      ).resolves.toEqual({ evaluated: 1, triggered: 0 });
      await expect(
        evaluateAlertTick(first.id, 'ETH', 3100, new Date('2026-12-04T12:01:00Z')),
      ).resolves.toEqual({ evaluated: 1, triggered: 1 });
      await expect(
        evaluateAlertTick(first.id, 'ETH', 3200, new Date('2026-12-04T12:02:00Z')),
      ).resolves.toEqual({ evaluated: 1, triggered: 0 });
      await expect(listAlertEvents(first.id)).resolves.toHaveLength(1);
      await expect(listNotificationOutbox(first.id)).resolves.toHaveLength(2);
      await expect(dispatchNotificationOutbox(first.id)).resolves.toEqual({
        delivered: 2,
        failed: 0,
      });
      const delivered = await listNotificationOutbox(first.id);
      expect(delivered.map((item) => item.status)).toEqual(['DELIVERED', 'DELIVERED']);
      expect(
        delivered.every((item) => item.attempts === 1 && item.deliveredAt instanceof Date),
      ).toBe(true);
      expect((await listAlerts(first.id, { limit: 10 })).alerts[0]?.active).toBe(true);
      expect(await removeAlert(second.id, oldest.id)).toBe(false);
      expect(await removeAlert(first.id, oldest.id)).toBe(true);
    } finally {
      await close();
    }
  });
});
