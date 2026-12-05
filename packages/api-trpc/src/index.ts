/** @arquivo packages/api-trpc/src/index.ts @resumo Define a fronteira tRPC interna do Pulse. @porque Contexto e serviços injetados preservam autorização sem acoplar o pacote ao framework web. @modulo M8 Camada de API */
import { publicMarketQuotesFixture } from '@pulse/fixtures';
import {
  adminAuditLogListQuerySchema,
  adminUserListQuerySchema,
  alertIdSchema,
  alertListQuerySchema,
  alertTickSchema,
  createAlertSchema,
  createWalletSchema,
  holdingSchema,
  marketSymbolSchema,
  pushSubscriptionSchema,
  type Role,
  updateAlertSchema,
  updateWalletSchema,
  walletIdSchema,
  walletListQuerySchema,
} from '@pulse/validators';
import { initTRPC, TRPCError } from '@trpc/server';
import { z } from 'zod';

const knownMarketSymbols = new Set(publicMarketQuotesFixture.map((quote) => quote.symbol));

export interface TrpcSession {
  readonly user: { readonly id: string; readonly role: Role };
}

export interface TrpcServices {
  readonly listWallets: (
    userId: string,
    input: { limit: number; cursor?: string | undefined },
  ) => Promise<unknown>;
  readonly createWallet: (
    userId: string,
    input: { name: string; baseCurrency: string },
  ) => Promise<unknown | null>;
  readonly getWallet: (userId: string, walletId: string) => Promise<unknown | null>;
  readonly updateWallet: (
    userId: string,
    walletId: string,
    input: { name: string; baseCurrency: string },
  ) => Promise<unknown | null>;
  readonly removeWallet: (userId: string, walletId: string) => Promise<boolean>;
  readonly upsertHolding: (
    userId: string,
    walletId: string,
    symbol: string,
    input: { quantity: number; averageCostUsd: number },
  ) => Promise<boolean>;
  readonly removeHolding: (userId: string, walletId: string, symbol: string) => Promise<boolean>;
  readonly listAlerts: (
    userId: string,
    input: { limit: number; cursor?: string | undefined },
  ) => Promise<unknown>;
  readonly createAlert: (
    userId: string,
    input: { symbol: string; condition: 'ABOVE' | 'BELOW'; threshold: number },
  ) => Promise<unknown>;
  readonly updateAlert: (
    userId: string,
    alertId: string,
    input: { symbol: string; condition: 'ABOVE' | 'BELOW'; threshold: number; active: boolean },
  ) => Promise<boolean>;
  readonly removeAlert: (userId: string, alertId: string) => Promise<boolean>;
  readonly listAlertEvents: (userId: string) => Promise<unknown>;
  readonly listNotificationOutbox: (userId: string) => Promise<unknown>;
  readonly savePushSubscription: (
    userId: string,
    input: { endpoint: string; provider: 'MOCK' | 'FCM' },
  ) => Promise<unknown>;
  readonly evaluateAlertTick: (
    userId: string,
    symbol: string,
    priceUsd: number,
    observedAt?: Date,
  ) => Promise<unknown>;
  readonly listAdminUsers: (input: {
    limit: number;
    cursor?: string | undefined;
    role?: Role | undefined;
  }) => Promise<unknown>;
  readonly listAdminAuditLogs: (input: {
    limit: number;
    cursor?: string | undefined;
    event?: string | undefined;
  }) => Promise<unknown>;
}

export interface TrpcContext {
  readonly session: TrpcSession | null;
  readonly services: TrpcServices;
}

const t = initTRPC.context<TrpcContext>().create();

const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) throw new TRPCError({ code: 'UNAUTHORIZED' });
  return next({ ctx: { ...ctx, session: ctx.session } });
});

const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.session.user.role !== 'ADMIN') throw new TRPCError({ code: 'FORBIDDEN' });
  return next({ ctx });
});

const market = t.router({
  list: t.procedure.query(() => publicMarketQuotesFixture),
});

const portfolio = t.router({
  wallets: protectedProcedure
    .input(walletListQuerySchema)
    .query(({ ctx, input }) => ctx.services.listWallets(ctx.session.user.id, input)),
  create: protectedProcedure.input(createWalletSchema).mutation(async ({ ctx, input }) => {
    const wallet = await ctx.services.createWallet(ctx.session.user.id, input);
    if (!wallet) throw new TRPCError({ code: 'CONFLICT', message: 'Carteira já existe.' });
    return wallet;
  }),
  byId: protectedProcedure.input(walletIdSchema).query(async ({ ctx, input }) => {
    const wallet = await ctx.services.getWallet(ctx.session.user.id, input);
    if (!wallet) throw new TRPCError({ code: 'NOT_FOUND', message: 'Carteira não encontrada.' });
    return wallet;
  }),
  update: protectedProcedure
    .input(z.object({ walletId: walletIdSchema, update: updateWalletSchema }))
    .mutation(async ({ ctx, input }) => {
      const wallet = await ctx.services.updateWallet(
        ctx.session.user.id,
        input.walletId,
        input.update,
      );
      if (!wallet) throw new TRPCError({ code: 'NOT_FOUND' });
      return wallet;
    }),
  remove: protectedProcedure.input(walletIdSchema).mutation(async ({ ctx, input }) => {
    const removed = await ctx.services.removeWallet(ctx.session.user.id, input);
    if (!removed) throw new TRPCError({ code: 'NOT_FOUND' });
    return { removed: true } as const;
  }),
  upsertHolding: protectedProcedure
    .input(
      z.object({ walletId: walletIdSchema, symbol: marketSymbolSchema, holding: holdingSchema }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!knownMarketSymbols.has(input.symbol)) throw new TRPCError({ code: 'NOT_FOUND' });
      const updated = await ctx.services.upsertHolding(
        ctx.session.user.id,
        input.walletId,
        input.symbol,
        input.holding,
      );
      if (!updated) throw new TRPCError({ code: 'NOT_FOUND' });
      return { updated: true } as const;
    }),
  removeHolding: protectedProcedure
    .input(z.object({ walletId: walletIdSchema, symbol: marketSymbolSchema }))
    .mutation(async ({ ctx, input }) => {
      if (!knownMarketSymbols.has(input.symbol)) throw new TRPCError({ code: 'NOT_FOUND' });
      const removed = await ctx.services.removeHolding(
        ctx.session.user.id,
        input.walletId,
        input.symbol,
      );
      if (!removed) throw new TRPCError({ code: 'NOT_FOUND' });
      return { removed: true } as const;
    }),
});

const alerts = t.router({
  list: protectedProcedure
    .input(alertListQuerySchema)
    .query(({ ctx, input }) => ctx.services.listAlerts(ctx.session.user.id, input)),
  create: protectedProcedure.input(createAlertSchema).mutation(({ ctx, input }) => {
    if (!knownMarketSymbols.has(input.symbol)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Símbolo desconhecido.' });
    }
    return ctx.services.createAlert(ctx.session.user.id, input);
  }),
  update: protectedProcedure
    .input(z.object({ alertId: alertIdSchema, update: updateAlertSchema }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.services.updateAlert(
        ctx.session.user.id,
        input.alertId,
        input.update,
      );
      if (!updated) throw new TRPCError({ code: 'NOT_FOUND' });
      return { updated: true } as const;
    }),
  remove: protectedProcedure.input(alertIdSchema).mutation(async ({ ctx, input }) => {
    const removed = await ctx.services.removeAlert(ctx.session.user.id, input);
    if (!removed) throw new TRPCError({ code: 'NOT_FOUND' });
    return { removed: true } as const;
  }),
  events: protectedProcedure.query(({ ctx }) => ctx.services.listAlertEvents(ctx.session.user.id)),
  outbox: protectedProcedure.query(({ ctx }) =>
    ctx.services.listNotificationOutbox(ctx.session.user.id),
  ),
  subscribe: protectedProcedure
    .input(pushSubscriptionSchema)
    .mutation(({ ctx, input }) => ctx.services.savePushSubscription(ctx.session.user.id, input)),
  tick: protectedProcedure
    .input(alertTickSchema)
    .mutation(({ ctx, input }) =>
      ctx.services.evaluateAlertTick(
        ctx.session.user.id,
        input.symbol,
        input.priceUsd,
        input.observedAt,
      ),
    ),
});

const admin = t.router({
  users: adminProcedure
    .input(adminUserListQuerySchema)
    .query(({ ctx, input }) => ctx.services.listAdminUsers(input)),
  auditLogs: adminProcedure
    .input(adminAuditLogListQuerySchema)
    .query(({ ctx, input }) => ctx.services.listAdminAuditLogs(input)),
});

export const appRouter = t.router({ market, portfolio, alerts, admin });
export type AppRouter = typeof appRouter;

export function createTrpcCaller(context: TrpcContext) {
  return appRouter.createCaller(context);
}
