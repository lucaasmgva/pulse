-- @arquivo  packages/db/drizzle/0008_admin_api.sql
-- @resumo   Indexa coleções administrativas para paginação e filtros estáveis.
-- @porque   Listagens globais de usuários e auditoria não podem degradar para scans sem limite.
CREATE INDEX IF NOT EXISTS "users_created_id_index"
  ON "users" ("created_at" DESC, "id" DESC);
CREATE INDEX IF NOT EXISTS "users_role_created_id_index"
  ON "users" ("role", "created_at" DESC, "id" DESC);
CREATE INDEX IF NOT EXISTS "auth_audit_logs_created_id_index"
  ON "auth_audit_logs" ("created_at" DESC, "id" DESC);
CREATE INDEX IF NOT EXISTS "auth_audit_logs_event_created_id_index"
  ON "auth_audit_logs" ("event", "created_at" DESC, "id" DESC);