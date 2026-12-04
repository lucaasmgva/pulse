-- @arquivo  packages/db/drizzle/0001_better_auth_core.sql
-- @resumo   Alinha tabelas plurais existentes ao schema principal do Better Auth.
-- @porque   Credenciais locais existentes continuam compatíveis enquanto OAuth, verificações e sessões HTTP ganham as colunas exigidas.
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "ip_address" text;
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "user_agent" text;
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now();

ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "access_token" text;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "refresh_token" text;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "access_token_expires_at" timestamptz;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "refresh_token_expires_at" timestamptz;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "scope" text;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "id_token" text;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS "verifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "identifier" varchar(320) NOT NULL,
  "value" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "verifications_identifier_value_unique"
  ON "verifications" ("identifier", "value");