/**
 * @arquivo apps/web/src/lib/trpc/context.ts
 * @resumo Adapta sessão Better Auth e serviços Drizzle ao contexto tRPC compartilhado.
 * @porque O router não deve importar Next.js nem persistência concreta.
 * @modulo M8 Camada de API
 */
import type { TrpcContext, TrpcServices } from '@pulse/api-trpc';
import type { AuthAuditEvent } from '@pulse/validators';
import { TRPCError } from '@trpc/server';
import { decodeAdminCursor, listAdminAuditLogs, listAdminUsers } from '../admin/admin';
import {
  createAlert,
  decodeAlertCursor,
  evaluateAlertTick,
  listAlertEvents,
  listAlerts,
  listNotificationOutbox,
  removeAlert,
  savePushSubscription,
  updateAlert,
} from '../alerts/alerts';
import { getPulseSession } from '../auth/session';
import {
  createWallet,
  decodeWalletCursor,
  getWallet,
  listWallets,
  removeHolding,
  removeWallet,
  updateWallet,
  upsertHolding,
} from '../portfolio/wallets';

function invalidCursor(): never {
  throw new TRPCError({ code: 'BAD_REQUEST', message: 'Cursor inválido.' });
}

function optionalCursor<T>(cursor: string | undefined, decode: (value: string) => T | null) {
  if (!cursor) return undefined;
  return decode(cursor) ?? invalidCursor();
}

export const trpcServices: TrpcServices = {
  listWallets: (userId, input) => {
    const cursor = optionalCursor(input.cursor, decodeWalletCursor);
    return listWallets(userId, cursor ? { limit: input.limit, cursor } : { limit: input.limit });
  },
  createWallet,
  getWallet,
  updateWallet,
  removeWallet,
  upsertHolding,
  removeHolding,
  listAlerts: (userId, input) => {
    const cursor = optionalCursor(input.cursor, decodeAlertCursor);
    return listAlerts(userId, cursor ? { limit: input.limit, cursor } : { limit: input.limit });
  },
  createAlert,
  updateAlert,
  removeAlert,
  listAlertEvents,
  listNotificationOutbox,
  savePushSubscription,
  evaluateAlertTick,
  listAdminUsers: (input) => {
    const options = {
      limit: input.limit,
      ...(input.cursor ? { cursor: decodeAdminCursorOrThrow(input.cursor) } : {}),
      ...(input.role ? { role: input.role } : {}),
    };
    return listAdminUsers(options);
  },
  listAdminAuditLogs: (input) => {
    const options = {
      limit: input.limit,
      ...(input.cursor ? { cursor: decodeAdminCursorOrThrow(input.cursor) } : {}),
      ...(input.event ? { event: input.event as AuthAuditEvent } : {}),
    };
    return listAdminAuditLogs(options);
  },
};

function decodeAdminCursorOrThrow(cursor: string) {
  return optionalCursor(cursor, decodeAdminCursor) ?? invalidCursor();
}

export async function createTrpcContext(): Promise<TrpcContext> {
  const session = await getPulseSession();
  return {
    session: session ? { user: { id: session.user.id, role: session.user.role } } : null,
    services: trpcServices,
  };
}
