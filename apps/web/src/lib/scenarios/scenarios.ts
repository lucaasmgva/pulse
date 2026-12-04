/**
 * @arquivo  apps/web/src/lib/scenarios/scenarios.ts
 * @resumo   Persiste documentos de simulação paginados e isolados por titular.
 * @porque   Cenários são dados estruturados; ownership e cursor devem fazer parte das queries SQL.
 * @modulo   M8 Camada de API
 */
import { createDatabaseConnection, scenarios } from '@pulse/db';
import type { CreateScenarioInput, ScenarioPayload, UpdateScenarioInput } from '@pulse/validators';
import { and, desc, eq, lt, or } from 'drizzle-orm';

const localDatabaseUrl = 'postgresql://pulse:pulse_local_only@localhost:5432/pulse';

function openDatabase() {
  return createDatabaseConnection(process.env.DATABASE_URL ?? localDatabaseUrl);
}

export interface ScenarioRecord {
  readonly id: string;
  readonly name: string;
  readonly payload: ScenarioPayload;
  readonly published: boolean;
  readonly createdAt: Date;
}

interface ScenarioCursor {
  readonly createdAt: string;
  readonly id: string;
}

export interface ScenarioPage {
  readonly scenarios: readonly ScenarioRecord[];
  readonly nextCursor: string | null;
}

const selection = {
  id: scenarios.id,
  name: scenarios.name,
  payload: scenarios.payload,
  published: scenarios.published,
  createdAt: scenarios.createdAt,
};

function normalizeRecord(row: typeof scenarios.$inferSelect): ScenarioRecord {
  return {
    id: row.id,
    name: row.name,
    payload: row.payload as ScenarioPayload,
    published: row.published,
    createdAt: row.createdAt,
  };
}

function encodeCursor(scenario: ScenarioRecord): string {
  return Buffer.from(
    JSON.stringify({ createdAt: scenario.createdAt.toISOString(), id: scenario.id }),
  ).toString('base64url');
}

export function decodeScenarioCursor(cursor: string): ScenarioCursor | null {
  try {
    const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as unknown;
    if (!value || typeof value !== 'object') return null;
    const candidate = value as Record<string, unknown>;
    if (typeof candidate.createdAt !== 'string' || Number.isNaN(Date.parse(candidate.createdAt)))
      return null;
    if (
      typeof candidate.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        candidate.id,
      )
    )
      return null;
    return { createdAt: candidate.createdAt, id: candidate.id };
  } catch {
    return null;
  }
}

export async function listScenarios(
  userId: string,
  options: { readonly limit: number; readonly cursor?: ScenarioCursor },
): Promise<ScenarioPage> {
  const { close, db } = openDatabase();
  try {
    const cursorDate = options.cursor ? new Date(options.cursor.createdAt) : undefined;
    const cursorFilter =
      cursorDate && options.cursor
        ? or(
            lt(scenarios.createdAt, cursorDate),
            and(eq(scenarios.createdAt, cursorDate), lt(scenarios.id, options.cursor.id)),
          )
        : undefined;
    const rows = await db
      .select(selection)
      .from(scenarios)
      .where(
        cursorFilter
          ? and(eq(scenarios.userId, userId), cursorFilter)
          : eq(scenarios.userId, userId),
      )
      .orderBy(desc(scenarios.createdAt), desc(scenarios.id))
      .limit(options.limit + 1);
    const pageRows = rows.slice(0, options.limit).map((row) => normalizeRecord({ ...row, userId }));
    return {
      scenarios: pageRows,
      nextCursor:
        rows.length > options.limit
          ? encodeCursor(pageRows[pageRows.length - 1] as ScenarioRecord)
          : null,
    };
  } finally {
    await close();
  }
}

export async function createScenario(
  userId: string,
  input: CreateScenarioInput,
): Promise<ScenarioRecord | null> {
  const { close, db } = openDatabase();
  try {
    const [row] = await db
      .insert(scenarios)
      .values({ userId, ...input })
      .onConflictDoNothing({ target: [scenarios.userId, scenarios.name] })
      .returning(selection);
    return row ? normalizeRecord({ ...row, userId }) : null;
  } finally {
    await close();
  }
}

export async function getScenario(
  userId: string,
  scenarioId: string,
): Promise<ScenarioRecord | null> {
  const { close, db } = openDatabase();
  try {
    const [row] = await db
      .select(selection)
      .from(scenarios)
      .where(and(eq(scenarios.id, scenarioId), eq(scenarios.userId, userId)));
    return row ? normalizeRecord({ ...row, userId }) : null;
  } finally {
    await close();
  }
}

export async function updateScenario(
  userId: string,
  scenarioId: string,
  input: UpdateScenarioInput,
): Promise<'updated' | 'not-found' | 'conflict'> {
  const { close, db } = openDatabase();
  try {
    const conflicting = await db
      .select({ id: scenarios.id })
      .from(scenarios)
      .where(and(eq(scenarios.userId, userId), eq(scenarios.name, input.name)));
    if (conflicting.some((row) => row.id !== scenarioId)) return 'conflict';
    const updated = await db
      .update(scenarios)
      .set({ name: input.name, payload: input.payload, published: input.published })
      .where(and(eq(scenarios.id, scenarioId), eq(scenarios.userId, userId)))
      .returning({ id: scenarios.id });
    return updated.length === 1 ? 'updated' : 'not-found';
  } finally {
    await close();
  }
}

export async function removeScenario(userId: string, scenarioId: string): Promise<boolean> {
  const { close, db } = openDatabase();
  try {
    const removed = await db
      .delete(scenarios)
      .where(and(eq(scenarios.id, scenarioId), eq(scenarios.userId, userId)))
      .returning({ id: scenarios.id });
    return removed.length === 1;
  } finally {
    await close();
  }
}
