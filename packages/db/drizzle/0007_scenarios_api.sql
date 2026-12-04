-- @arquivo  packages/db/drizzle/0007_scenarios_api.sql
-- @resumo   Garante nome único e paginação estável dos cenários por titular.
-- @porque   Criação concorrente e cursor precisam de constraints/índices no banco real.
CREATE UNIQUE INDEX IF NOT EXISTS "scenarios_user_name_unique"
  ON "scenarios" ("user_id", "name");
CREATE INDEX IF NOT EXISTS "scenarios_user_created_id_index"
  ON "scenarios" ("user_id", "created_at" DESC, "id" DESC);