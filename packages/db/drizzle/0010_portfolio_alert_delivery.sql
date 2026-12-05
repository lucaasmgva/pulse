-- @arquivo  packages/db/drizzle/0010_portfolio_alert_delivery.sql
-- @resumo   Persiste estado de cruzamento, subscriptions e outbox idempotente da F6.
-- @porque   Avaliação e entrega precisam sobreviver a reinícios sem duplicar notificações.
ALTER TABLE "alerts" ADD COLUMN IF NOT EXISTS "previous_price" real;
ALTER TABLE "alerts" ADD COLUMN IF NOT EXISTS "last_evaluated_at" timestamp with time zone;

CREATE TABLE IF NOT EXISTS "push_subscriptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "endpoint" text NOT NULL,
  "provider" varchar(20) DEFAULT 'MOCK' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "push_subscriptions_user_endpoint_unique"
  ON "push_subscriptions" ("user_id", "endpoint");

CREATE TABLE IF NOT EXISTS "notification_outbox" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "alert_event_id" uuid NOT NULL REFERENCES "alert_events"("id") ON DELETE cascade,
  "channel" varchar(20) NOT NULL,
  "status" varchar(20) DEFAULT 'PENDING' NOT NULL,
  "payload" jsonb NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "last_error" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "delivered_at" timestamp with time zone
);
CREATE UNIQUE INDEX IF NOT EXISTS "notification_outbox_event_channel_unique"
  ON "notification_outbox" ("alert_event_id", "channel");
CREATE INDEX IF NOT EXISTS "notification_outbox_user_created_index"
  ON "notification_outbox" ("user_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "notification_outbox_status_created_index"
  ON "notification_outbox" ("status", "created_at");