-- @arquivo  packages/db/drizzle/0009_owned_collections_pagination.sql
-- @resumo   Completa índices de cursor das coleções privadas watchlist e carteiras.
-- @porque   A ordem histórica de criação precisa de desempate por UUID e consulta limitada por titular.
DROP INDEX IF EXISTS "watchlist_items_user_created_index";
CREATE INDEX IF NOT EXISTS "watchlist_items_user_created_id_index"
  ON "watchlist_items" ("user_id", "created_at", "id");
CREATE INDEX IF NOT EXISTS "wallets_user_created_id_index"
  ON "wallets" ("user_id", "created_at", "id");