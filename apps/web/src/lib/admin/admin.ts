/**
 * @arquivo  apps/web/src/lib/admin/admin.ts
 * @resumo   Pagina projeções administrativas seguras de usuários e auditoria.
 * @porque   Administração precisa de consultas limitadas que nunca selecionem tokens, hashes ou detalhes livres.
 * @modulo   M8 Camada de API
 */
import { authAuditLogs, createDatabaseConnection, users } from '@pulse/db';
import type { AuthAuditEvent, Role } from '@pulse/validators';
import { and, desc, eq, lt, or } from 'drizzle-orm';

const localDatabaseUrl = 'postgresql://pulse:pulse_local_only@localhost:5432/pulse';

function openDatabase() {
  return createDatabaseConnection(process.env.DATABASE_URL ?? localDatabaseUrl);
}

export interface AdminCursor {
  readonly createdAt: string;
  readonly id: string;
}

export interface AdminUserRecord {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly role: Role;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface AdminAuditLogRecord {
  readonly id: string;
  readonly userId: string | null;
  readonly email: string | null;
  readonly event: string;
  readonly createdAt: Date;
}

function encodeCursor(record: { readonly createdAt: Date; readonly id: string }): string {
  return Buffer.from(
    JSON.stringify({ createdAt: record.createdAt.toISOString(), id: record.id }),
  ).toString('base64url');
}

export function decodeAdminCursor(cursor: string): AdminCursor | null {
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

function cursorFilter(
  createdAtColumn: typeof users.createdAt | typeof authAuditLogs.createdAt,
  idColumn: typeof users.id | typeof authAuditLogs.id,
  cursor?: AdminCursor,
) {
  if (!cursor) return undefined;
  const cursorDate = new Date(cursor.createdAt);
  return or(
    lt(createdAtColumn, cursorDate),
    and(eq(createdAtColumn, cursorDate), lt(idColumn, cursor.id)),
  );
}

const userSelection = {
  id: users.id,
  name: users.name,
  email: users.email,
  emailVerified: users.emailVerified,
  role: users.role,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export async function listAdminUsers(options: {
  readonly limit: number;
  readonly cursor?: AdminCursor;
  readonly role?: Role;
}) {
  const { close, db } = openDatabase();
  try {
    const pagination = cursorFilter(users.createdAt, users.id, options.cursor);
    const filters = [options.role ? eq(users.role, options.role) : undefined, pagination].filter(
      (filter) => filter !== undefined,
    );
    const rows = await db
      .select(userSelection)
      .from(users)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(users.createdAt), desc(users.id))
      .limit(options.limit + 1);
    const pageRows = rows.slice(0, options.limit) as AdminUserRecord[];
    return {
      users: pageRows,
      nextCursor:
        rows.length > options.limit
          ? encodeCursor(pageRows[pageRows.length - 1] as AdminUserRecord)
          : null,
    };
  } finally {
    await close();
  }
}

const auditSelection = {
  id: authAuditLogs.id,
  userId: authAuditLogs.userId,
  email: authAuditLogs.email,
  event: authAuditLogs.event,
  createdAt: authAuditLogs.createdAt,
};

export async function listAdminAuditLogs(options: {
  readonly limit: number;
  readonly cursor?: AdminCursor;
  readonly event?: AuthAuditEvent;
}) {
  const { close, db } = openDatabase();
  try {
    const pagination = cursorFilter(authAuditLogs.createdAt, authAuditLogs.id, options.cursor);
    const filters = [
      options.event ? eq(authAuditLogs.event, options.event) : undefined,
      pagination,
    ].filter((filter) => filter !== undefined);
    const rows = await db
      .select(auditSelection)
      .from(authAuditLogs)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(authAuditLogs.createdAt), desc(authAuditLogs.id))
      .limit(options.limit + 1);
    const pageRows = rows.slice(0, options.limit) as AdminAuditLogRecord[];
    return {
      auditLogs: pageRows,
      nextCursor:
        rows.length > options.limit
          ? encodeCursor(pageRows[pageRows.length - 1] as AdminAuditLogRecord)
          : null,
    };
  } finally {
    await close();
  }
}
