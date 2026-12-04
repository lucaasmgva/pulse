-- @arquivo  packages/db/drizzle/0002_auth_audit.sql
-- @resumo   Mantém trilha mínima de eventos de autenticação.
-- @porque   Login, falha e logout precisam ser investigáveis sem registrar senhas ou tokens.
CREATE TABLE IF NOT EXISTS "auth_audit_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "email" varchar(320),
  "event" varchar(80) NOT NULL,
  "detail" jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);