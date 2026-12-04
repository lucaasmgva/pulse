-- @arquivo  packages/db/drizzle/0006_alerts_pagination.sql
-- @resumo   Indexa a ordenação estável da coleção paginada de alertas por titular.
-- @porque   Cursor por data e UUID evita offset instável sem degradar a consulta por usuário.
CREATE INDEX IF NOT EXISTS "alerts_user_created_id_index"
  ON "alerts" ("user_id", "created_at" DESC, "id" DESC);