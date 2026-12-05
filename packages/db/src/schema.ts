/**
 * @arquivo  packages/db/src/schema.ts
 * @resumo   Declara o schema PostgreSQL do domínio Pulse e as tabelas exigidas por autenticação e produto.
 * @porque   O schema TypeScript é a fonte de verdade para queries tipadas e migrations rastreáveis.
 * @antes    SQL solto deixava o tipo da aplicação divergir do banco.
 * @agora    Drizzle deriva operações e migrações do mesmo modelo explícito.
 * @modulo   M5 Dados
 */
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ['USER', 'PRO', 'ADMIN']);
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 80 }).notNull(),
    email: varchar('email', { length: 320 }).notNull(),
    emailVerified: boolean('email_verified').default(false).notNull(),
    role: roleEnum('role').default('USER').notNull(),
    image: text('image'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    index('users_created_id_index').on(table.createdAt.desc(), table.id.desc()),
    index('users_role_created_id_index').on(table.role, table.createdAt.desc(), table.id.desc()),
  ],
);
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: varchar('token', { length: 255 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('sessions_token_unique').on(table.token)],
);
export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    providerId: varchar('provider_id', { length: 80 }).notNull(),
    accountId: varchar('account_id', { length: 255 }).notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    idToken: text('id_token'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('accounts_provider_account_unique').on(table.providerId, table.accountId),
  ],
);
export const verifications = pgTable(
  'verifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    identifier: varchar('identifier', { length: 320 }).notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('verifications_identifier_value_unique').on(table.identifier, table.value),
  ],
);

export const authAuditLogs = pgTable(
  'auth_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    email: varchar('email', { length: 320 }),
    event: varchar('event', { length: 80 }).notNull(),
    detail: jsonb('detail'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('auth_audit_logs_created_id_index').on(table.createdAt.desc(), table.id.desc()),
    index('auth_audit_logs_event_created_id_index').on(
      table.event,
      table.createdAt.desc(),
      table.id.desc(),
    ),
  ],
);
export const passkeys = pgTable(
  'passkeys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }),
    credentialID: text('credential_id').notNull(),
    publicKey: text('public_key').notNull(),
    counter: integer('counter').default(0).notNull(),
    deviceType: varchar('device_type', { length: 32 }).notNull(),
    backedUp: boolean('backed_up').notNull(),
    transports: text('transports'),
    aaguid: varchar('aaguid', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('passkeys_credential_unique').on(table.credentialID)],
);
export const watchlistItems = pgTable(
  'watchlist_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    symbol: varchar('symbol', { length: 20 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('watchlist_items_user_symbol_unique').on(table.userId, table.symbol),
    index('watchlist_items_user_created_id_index').on(table.userId, table.createdAt, table.id),
  ],
);
export const wallets = pgTable(
  'wallets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 80 }).notNull(),
    baseCurrency: varchar('base_currency', { length: 8 }).default('USD').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('wallets_user_name_unique').on(table.userId, table.name),
    index('wallets_user_created_id_index').on(table.userId, table.createdAt, table.id),
  ],
);
export const holdings = pgTable(
  'holdings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    walletId: uuid('wallet_id')
      .notNull()
      .references(() => wallets.id, { onDelete: 'cascade' }),
    symbol: varchar('symbol', { length: 20 }).notNull(),
    quantity: real('quantity').notNull(),
    averageCostUsd: real('average_cost_usd').notNull(),
  },
  (table) => [uniqueIndex('holdings_wallet_symbol_unique').on(table.walletId, table.symbol)],
);
export const scenarios = pgTable(
  'scenarios',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    payload: jsonb('payload').notNull(),
    published: boolean('published').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('scenarios_user_name_unique').on(table.userId, table.name),
    index('scenarios_user_created_id_index').on(
      table.userId,
      table.createdAt.desc(),
      table.id.desc(),
    ),
  ],
);
export const alerts = pgTable(
  'alerts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    symbol: varchar('symbol', { length: 20 }).notNull(),
    condition: varchar('condition', { length: 20 }).notNull(),
    threshold: real('threshold').notNull(),
    active: boolean('active').default(true).notNull(),
    previousPrice: real('previous_price'),
    lastEvaluatedAt: timestamp('last_evaluated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('alerts_user_created_id_index').on(table.userId, table.createdAt.desc(), table.id.desc()),
  ],
);
export const alertEvents = pgTable('alert_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  alertId: uuid('alert_id')
    .notNull()
    .references(() => alerts.id, { onDelete: 'cascade' }),
  price: real('price').notNull(),
  triggeredAt: timestamp('triggered_at', { withTimezone: true }).defaultNow().notNull(),
});
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    provider: varchar('provider', { length: 20 }).default('MOCK').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('push_subscriptions_user_endpoint_unique').on(table.userId, table.endpoint),
  ],
);
export const notificationOutbox = pgTable(
  'notification_outbox',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    alertEventId: uuid('alert_event_id')
      .notNull()
      .references(() => alertEvents.id, { onDelete: 'cascade' }),
    channel: varchar('channel', { length: 20 }).notNull(),
    status: varchar('status', { length: 20 }).default('PENDING').notNull(),
    payload: jsonb('payload').notNull(),
    attempts: integer('attempts').default(0).notNull(),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('notification_outbox_event_channel_unique').on(table.alertEventId, table.channel),
    index('notification_outbox_user_created_index').on(table.userId, table.createdAt.desc()),
    index('notification_outbox_status_created_index').on(table.status, table.createdAt),
  ],
);
export const aiRuns = pgTable('ai_runs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  input: text('input').notNull(),
  output: jsonb('output'),
  provider: varchar('provider', { length: 80 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
export const featureFlags = pgTable('feature_flags', {
  key: varchar('key', { length: 100 }).primaryKey(),
  enabled: boolean('enabled').default(false).notNull(),
  description: text('description').notNull(),
});
export const flagOverrides = pgTable(
  'flag_overrides',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    flagKey: varchar('flag_key', { length: 100 })
      .notNull()
      .references(() => featureFlags.key, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    enabled: boolean('enabled').notNull(),
  },
  (table) => [uniqueIndex('flag_overrides_user_flag_unique').on(table.flagKey, table.userId)],
);
export const experiments = pgTable(
  'experiments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    key: varchar('key', { length: 100 }).notNull(),
    variants: jsonb('variants').notNull(),
    active: boolean('active').default(false).notNull(),
  },
  (table) => [uniqueIndex('experiments_key_unique').on(table.key)],
);
export const priceCache = pgTable('price_cache', {
  symbol: varchar('symbol', { length: 20 }).primaryKey(),
  priceUsd: real('price_usd').notNull(),
  observedAt: timestamp('observed_at', { withTimezone: true }).defaultNow().notNull(),
});
