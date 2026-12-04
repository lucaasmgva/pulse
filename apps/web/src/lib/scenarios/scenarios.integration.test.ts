/**
 * @arquivo  apps/web/src/lib/scenarios/scenarios.integration.test.ts
 * @resumo   Verifica paginação, substituição e isolamento dos cenários no PostgreSQL.
 * @porque   Constraints e ownership precisam ser comprovados no banco real, não só por mocks.
 * @modulo   M8 Camada de API
 */
import { randomUUID } from 'node:crypto';
import { createDatabaseConnection, scenarios, users } from '@pulse/db';
import { eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createScenario,
  decodeScenarioCursor,
  getScenario,
  listScenarios,
  removeScenario,
  updateScenario,
} from './scenarios';

const databaseUrl = process.env.DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;
const firstEmail = `scenario-one-${randomUUID()}@pulse.local`;
const secondEmail = `scenario-two-${randomUUID()}@pulse.local`;
const payload = {
  initialCapitalUsd: 10000,
  horizonDays: 365,
  allocations: [
    { symbol: 'BTC', allocationPercent: 60 },
    { symbol: 'ETH', allocationPercent: 40 },
  ],
};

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

integration('scenario persistence', () => {
  it('enforces names, paginates, replaces and isolates documents', async () => {
    const { close, db } = createDatabaseConnection(databaseUrl as string);
    try {
      const [first] = await db
        .insert(users)
        .values({ name: 'Scenario One', email: firstEmail })
        .returning({ id: users.id });
      const [second] = await db
        .insert(users)
        .values({ name: 'Scenario Two', email: secondEmail })
        .returning({ id: users.id });
      if (!first || !second) throw new Error('Não foi possível criar usuários de teste.');

      const oldest = await createScenario(first.id, { name: 'Antigo', payload, published: false });
      const newest = await createScenario(first.id, { name: 'Novo', payload, published: false });
      expect(oldest).not.toBeNull();
      expect(newest).not.toBeNull();
      expect(
        await createScenario(first.id, { name: 'Novo', payload, published: false }),
      ).toBeNull();
      if (!oldest || !newest) throw new Error('Não foi possível criar cenários de teste.');
      await db
        .update(scenarios)
        .set({ createdAt: sql`'2026-12-04T10:00:00Z'::timestamptz` })
        .where(eq(scenarios.id, oldest.id));
      await db
        .update(scenarios)
        .set({ createdAt: sql`'2026-12-04T11:00:00Z'::timestamptz` })
        .where(eq(scenarios.id, newest.id));

      const firstPage = await listScenarios(first.id, { limit: 1 });
      expect(firstPage.scenarios.map((scenario) => scenario.id)).toEqual([newest.id]);
      const cursor = decodeScenarioCursor(firstPage.nextCursor ?? '');
      if (!cursor) throw new Error('O cursor da primeira página deveria ser válido.');
      const secondPage = await listScenarios(first.id, { limit: 1, cursor });
      expect(secondPage.scenarios.map((scenario) => scenario.id)).toEqual([oldest.id]);
      expect(await getScenario(second.id, newest.id)).toBeNull();

      expect(
        await updateScenario(first.id, newest.id, {
          name: 'Novo atualizado',
          payload: { ...payload, horizonDays: 730 },
          published: true,
        }),
      ).toBe('updated');
      await expect(getScenario(first.id, newest.id)).resolves.toMatchObject({
        name: 'Novo atualizado',
        published: true,
        payload: { horizonDays: 730 },
      });
      expect(
        await updateScenario(second.id, newest.id, { name: 'X', payload, published: false }),
      ).toBe('not-found');
      expect(await removeScenario(second.id, oldest.id)).toBe(false);
      expect(await removeScenario(first.id, oldest.id)).toBe(true);
    } finally {
      await close();
    }
  });
});
