-- @arquivo  packages/db/drizzle/0000_f2_auth.sql
-- @resumo   Migration inicial do domínio de autenticação e portfólio do Pulse.
-- @porque   A F2 precisa de uma base PostgreSQL auditável, mesmo quando mock é o modo local padrão.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE TYPE "role" AS ENUM ('USER', 'PRO', 'ADMIN');
CREATE TABLE "users" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "name" varchar(80) NOT NULL, "email" varchar(320) NOT NULL, "email_verified" boolean NOT NULL DEFAULT false, "role" "role" NOT NULL DEFAULT 'USER', "image" text, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX "users_email_unique" ON "users" ("email");
CREATE TABLE "sessions" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "token" varchar(255) NOT NULL, "expires_at" timestamptz NOT NULL, "created_at" timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX "sessions_token_unique" ON "sessions" ("token");
CREATE TABLE "accounts" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "provider_id" varchar(80) NOT NULL, "account_id" varchar(255) NOT NULL, "password" text, "created_at" timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX "accounts_provider_account_unique" ON "accounts" ("provider_id", "account_id");
CREATE TABLE "passkeys" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "credential_id" text NOT NULL, "public_key" text NOT NULL, "counter" integer NOT NULL DEFAULT 0, "created_at" timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX "passkeys_credential_unique" ON "passkeys" ("credential_id");
CREATE TABLE "wallets" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "name" varchar(80) NOT NULL, "base_currency" varchar(8) NOT NULL DEFAULT 'USD', "created_at" timestamptz NOT NULL DEFAULT now());
CREATE TABLE "holdings" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "wallet_id" uuid NOT NULL REFERENCES "wallets"("id") ON DELETE CASCADE, "symbol" varchar(20) NOT NULL, "quantity" real NOT NULL, "average_cost_usd" real NOT NULL);
CREATE TABLE "scenarios" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "name" varchar(120) NOT NULL, "payload" jsonb NOT NULL, "published" boolean NOT NULL DEFAULT false, "created_at" timestamptz NOT NULL DEFAULT now());
CREATE TABLE "alerts" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "symbol" varchar(20) NOT NULL, "condition" varchar(20) NOT NULL, "threshold" real NOT NULL, "active" boolean NOT NULL DEFAULT true, "created_at" timestamptz NOT NULL DEFAULT now());
CREATE TABLE "alert_events" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "alert_id" uuid NOT NULL REFERENCES "alerts"("id") ON DELETE CASCADE, "price" real NOT NULL, "triggered_at" timestamptz NOT NULL DEFAULT now());
CREATE TABLE "ai_runs" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL, "input" text NOT NULL, "output" jsonb, "provider" varchar(80) NOT NULL, "created_at" timestamptz NOT NULL DEFAULT now());
CREATE TABLE "feature_flags" ("key" varchar(100) PRIMARY KEY, "enabled" boolean NOT NULL DEFAULT false, "description" text NOT NULL);
CREATE TABLE "flag_overrides" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "flag_key" varchar(100) NOT NULL REFERENCES "feature_flags"("key") ON DELETE CASCADE, "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "enabled" boolean NOT NULL);
CREATE UNIQUE INDEX "flag_overrides_user_flag_unique" ON "flag_overrides" ("flag_key", "user_id");
CREATE TABLE "experiments" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "key" varchar(100) NOT NULL, "variants" jsonb NOT NULL, "active" boolean NOT NULL DEFAULT false);
CREATE UNIQUE INDEX "experiments_key_unique" ON "experiments" ("key");
CREATE TABLE "price_cache" ("symbol" varchar(20) PRIMARY KEY, "price_usd" real NOT NULL, "observed_at" timestamptz NOT NULL DEFAULT now());
