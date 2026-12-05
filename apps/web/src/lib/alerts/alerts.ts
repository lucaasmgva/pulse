/**
 * @arquivo  apps/web/src/lib/alerts/alerts.ts
 * @resumo   Persiste e pagina alertas de preço pertencentes ao titular autenticado.
 * @porque   Escopo e cursor precisam integrar a consulta SQL para evitar vazamento e páginas instáveis.
 * @modulo   M8 Camada de API
 */
import {
  alertEvents,
  alerts,
  createDatabaseConnection,
  notificationOutbox,
  pushSubscriptions,
  users,
} from '@pulse/db';
import type {
  AlertCondition,
  CreateAlertInput,
  PushSubscriptionInput,
  UpdateAlertInput,
} from '@pulse/validators';
import { and, desc, eq, lt, or } from 'drizzle-orm';
import { sendPriceAlertEmail } from '../auth/mail';
import { crossedThreshold } from './crossing';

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
  readonly previousPrice: number | null;
  readonly lastEvaluatedAt: Date | null;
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
  previousPrice: alerts.previousPrice,
  lastEvaluatedAt: alerts.lastEvaluatedAt,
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

export async function updateAlert(
  userId: string,
  alertId: string,
  input: UpdateAlertInput,
): Promise<boolean> {
  const { close, db } = openDatabase();
  try {
    const updated = await db
      .update(alerts)
      .set({ ...input, previousPrice: null, lastEvaluatedAt: null })
      .where(and(eq(alerts.id, alertId), eq(alerts.userId, userId)))
      .returning({ id: alerts.id });
    return updated.length === 1;
  } finally {
    await close();
  }
}

export async function savePushSubscription(userId: string, input: PushSubscriptionInput) {
  const { close, db } = openDatabase();
  try {
    const [subscription] = await db
      .insert(pushSubscriptions)
      .values({ userId, ...input })
      .onConflictDoUpdate({
        target: [pushSubscriptions.userId, pushSubscriptions.endpoint],
        set: { provider: input.provider },
      })
      .returning({
        id: pushSubscriptions.id,
        endpoint: pushSubscriptions.endpoint,
        provider: pushSubscriptions.provider,
      });
    return subscription;
  } finally {
    await close();
  }
}

export async function listAlertEvents(userId: string) {
  const { close, db } = openDatabase();
  try {
    return await db
      .select({
        id: alertEvents.id,
        alertId: alertEvents.alertId,
        price: alertEvents.price,
        triggeredAt: alertEvents.triggeredAt,
      })
      .from(alertEvents)
      .innerJoin(alerts, and(eq(alerts.id, alertEvents.alertId), eq(alerts.userId, userId)))
      .orderBy(desc(alertEvents.triggeredAt))
      .limit(100);
  } finally {
    await close();
  }
}

export async function listNotificationOutbox(userId: string) {
  const { close, db } = openDatabase();
  try {
    return await db
      .select({
        id: notificationOutbox.id,
        channel: notificationOutbox.channel,
        status: notificationOutbox.status,
        payload: notificationOutbox.payload,
        attempts: notificationOutbox.attempts,
        createdAt: notificationOutbox.createdAt,
        deliveredAt: notificationOutbox.deliveredAt,
      })
      .from(notificationOutbox)
      .where(eq(notificationOutbox.userId, userId))
      .orderBy(desc(notificationOutbox.createdAt))
      .limit(100);
  } finally {
    await close();
  }
}

interface AlertNotificationPayload {
  readonly symbol: string;
  readonly condition: string;
  readonly threshold: number;
  readonly priceUsd: number;
}

function notificationPayload(value: unknown): AlertNotificationPayload | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.symbol === 'string' &&
    typeof candidate.condition === 'string' &&
    typeof candidate.threshold === 'number' &&
    typeof candidate.priceUsd === 'number'
    ? {
        symbol: candidate.symbol,
        condition: candidate.condition,
        threshold: candidate.threshold,
        priceUsd: candidate.priceUsd,
      }
    : null;
}

export async function dispatchNotificationOutbox(
  userId: string,
): Promise<{ delivered: number; failed: number }> {
  const { close, db } = openDatabase();
  try {
    const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId));
    if (!user) return { delivered: 0, failed: 0 };
    const pending = await db
      .select({
        id: notificationOutbox.id,
        channel: notificationOutbox.channel,
        payload: notificationOutbox.payload,
        attempts: notificationOutbox.attempts,
      })
      .from(notificationOutbox)
      .where(and(eq(notificationOutbox.userId, userId), eq(notificationOutbox.status, 'PENDING')))
      .orderBy(notificationOutbox.createdAt)
      .limit(100);
    let delivered = 0;
    let failed = 0;
    for (const item of pending) {
      try {
        const payload = notificationPayload(item.payload);
        if (!payload) throw new Error('PAYLOAD_INVALID');
        if (item.channel === 'EMAIL') await sendPriceAlertEmail({ email: user.email, ...payload });
        await db
          .update(notificationOutbox)
          .set({
            status: 'DELIVERED',
            attempts: item.attempts + 1,
            lastError: null,
            deliveredAt: new Date(),
          })
          .where(and(eq(notificationOutbox.id, item.id), eq(notificationOutbox.userId, userId)));
        delivered += 1;
      } catch (error) {
        await db
          .update(notificationOutbox)
          .set({
            status: 'FAILED',
            attempts: item.attempts + 1,
            lastError: error instanceof Error ? error.message.slice(0, 500) : 'UNKNOWN_ERROR',
          })
          .where(and(eq(notificationOutbox.id, item.id), eq(notificationOutbox.userId, userId)));
        failed += 1;
      }
    }
    return { delivered, failed };
  } finally {
    await close();
  }
}

export async function evaluateAlertTick(
  userId: string,
  symbol: string,
  priceUsd: number,
  observedAt = new Date(),
): Promise<{ evaluated: number; triggered: number }> {
  const { close, db } = openDatabase();
  try {
    return await db.transaction(async (transaction) => {
      const candidates = await transaction
        .select({
          id: alerts.id,
          userId: alerts.userId,
          condition: alerts.condition,
          threshold: alerts.threshold,
          previousPrice: alerts.previousPrice,
        })
        .from(alerts)
        .where(and(eq(alerts.userId, userId), eq(alerts.symbol, symbol), eq(alerts.active, true)));
      let triggered = 0;
      for (const alert of candidates) {
        const condition = alert.condition as AlertCondition;
        if (crossedThreshold(condition, alert.threshold, alert.previousPrice, priceUsd)) {
          const [event] = await transaction
            .insert(alertEvents)
            .values({ alertId: alert.id, price: priceUsd, triggeredAt: observedAt })
            .returning({ id: alertEvents.id });
          if (event) {
            const payload = {
              alertId: alert.id,
              symbol,
              condition,
              threshold: alert.threshold,
              priceUsd,
              observedAt: observedAt.toISOString(),
            };
            await transaction.insert(notificationOutbox).values([
              { userId: alert.userId, alertEventId: event.id, channel: 'PUSH', payload },
              { userId: alert.userId, alertEventId: event.id, channel: 'EMAIL', payload },
            ]);
            triggered += 1;
          }
        }
        await transaction
          .update(alerts)
          .set({ previousPrice: priceUsd, lastEvaluatedAt: observedAt })
          .where(eq(alerts.id, alert.id));
      }
      return { evaluated: candidates.length, triggered };
    });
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
