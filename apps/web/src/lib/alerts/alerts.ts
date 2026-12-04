/**
 * @arquivo  apps/web/src/lib/alerts/alerts.ts
 * @resumo   Persiste e pagina alertas de preço pertencentes ao titular autenticado.
 * @porque   Escopo e cursor precisam integrar a consulta SQL para evitar vazamento e páginas instáveis.
 * @modulo   M8 Camada de API
 */
import { alerts, createDatabaseConnection } from '@pulse/db';
import type { AlertCondition, CreateAlertInput } from '@pulse/validators';
import { and, desc, eq, lt, or } from 'drizzle-orm';

const localDatabaseUrl = 'postgresql://pulse:pulse_local_only@localhost:5432/pulse';

function openDatabase() {
  return createDatabaseConnection(process.env.DATABASE_URL ?? localDatabaseUrl);
}

export interface AlertRecord {
  readonly id: string;
  readonly symbol: string;
  readonly condition: AlertCondition;
  readonly threshold: number;
  readonly active: boolean;
  readonly createdAt: Date;
}

interface AlertCursor {
  readonly createdAt: string;
  readonly id: string;
}

export interface AlertPage {
  readonly alerts: readonly AlertRecord[];
  readonly nextCursor: string | null;
}

function encodeCursor(alert: AlertRecord): string {
  return Buffer.from(
    JSON.stringify({ createdAt: alert.createdAt.toISOString(), id: alert.id }),
  ).toString('base64url');
}

export function decodeAlertCursor(cursor: string): AlertCursor | null {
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

const selection = {
  id: alerts.id,
  symbol: alerts.symbol,
  condition: alerts.condition,
  threshold: alerts.threshold,
  active: alerts.active,
  createdAt: alerts.createdAt,
};

export async function listAlerts(
  userId: string,
  options: { readonly limit: number; readonly cursor?: AlertCursor },
): Promise<AlertPage> {
  const { close, db } = openDatabase();
  try {
    const cursorDate = options.cursor ? new Date(options.cursor.createdAt) : undefined;
    const cursorFilter =
      cursorDate && options.cursor
        ? or(
            lt(alerts.createdAt, cursorDate),
            and(eq(alerts.createdAt, cursorDate), lt(alerts.id, options.cursor.id)),
          )
        : undefined;
    const rows = await db
      .select(selection)
      .from(alerts)
      .where(
        cursorFilter ? and(eq(alerts.userId, userId), cursorFilter) : eq(alerts.userId, userId),
      )
      .orderBy(desc(alerts.createdAt), desc(alerts.id))
      .limit(options.limit + 1);
    const pageRows = rows.slice(0, options.limit).map((row) => ({
      ...row,
      condition: row.condition as AlertCondition,
    }));
    return {
      alerts: pageRows,
      nextCursor:
        rows.length > options.limit
          ? encodeCursor(pageRows[pageRows.length - 1] as AlertRecord)
          : null,
    };
  } finally {
    await close();
  }
}

export async function createAlert(userId: string, input: CreateAlertInput): Promise<AlertRecord> {
  const { close, db } = openDatabase();
  try {
    const [alert] = await db
      .insert(alerts)
      .values({ userId, ...input })
      .returning(selection);
    if (!alert) throw new Error('ALERT_CREATE_FAILED');
    return { ...alert, condition: alert.condition as AlertCondition };
  } finally {
    await close();
  }
}

export async function updateAlertActive(
  userId: string,
  alertId: string,
  active: boolean,
): Promise<boolean> {
  const { close, db } = openDatabase();
  try {
    const updated = await db
      .update(alerts)
      .set({ active })
      .where(and(eq(alerts.id, alertId), eq(alerts.userId, userId)))
      .returning({ id: alerts.id });
    return updated.length === 1;
  } finally {
    await close();
  }
}

export async function removeAlert(userId: string, alertId: string): Promise<boolean> {
  const { close, db } = openDatabase();
  try {
    const removed = await db
      .delete(alerts)
      .where(and(eq(alerts.id, alertId), eq(alerts.userId, userId)))
      .returning({ id: alerts.id });
    return removed.length === 1;
  } finally {
    await close();
  }
}
