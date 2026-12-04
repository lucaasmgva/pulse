-- @arquivo  packages/db/drizzle/0003_better_auth_passkeys.sql
-- @resumo   Alinha a tabela de credenciais WebAuthn ao plugin oficial Better Auth Passkey.
-- @porque   Passkeys precisam reter metadados de contador, backup e autenticador para validação WebAuthn segura.
ALTER TABLE "passkeys" ADD COLUMN IF NOT EXISTS "name" varchar(120);
ALTER TABLE "passkeys" ADD COLUMN IF NOT EXISTS "device_type" varchar(32);
ALTER TABLE "passkeys" ADD COLUMN IF NOT EXISTS "backed_up" boolean;
ALTER TABLE "passkeys" ADD COLUMN IF NOT EXISTS "transports" text;
ALTER TABLE "passkeys" ADD COLUMN IF NOT EXISTS "aaguid" varchar(64);

-- Não há passkeys utilizáveis antes da ativação do plugin. Defaults evitam quebra caso exista dado legado.
UPDATE "passkeys" SET "device_type" = 'singleDevice' WHERE "device_type" IS NULL;
UPDATE "passkeys" SET "backed_up" = false WHERE "backed_up" IS NULL;
ALTER TABLE "passkeys" ALTER COLUMN "device_type" SET NOT NULL;
ALTER TABLE "passkeys" ALTER COLUMN "backed_up" SET NOT NULL;
CREATE INDEX IF NOT EXISTS "passkeys_user_id_index" ON "passkeys" ("user_id");