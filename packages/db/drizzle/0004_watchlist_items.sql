-- @arquivo  packages/db/drizzle/0004_watchlist_items.sql
-- @resumo   Persiste os símbolos acompanhados individualmente por cada usuário.
-- @porque   A watchlist precisa sobreviver à sessão e jamais cruzar dados entre contas.
CREATE TABLE IF NOT EXISTS "watchlist_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "symbol" varchar(20) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "watchlist_items_user_symbol_unique"
  ON "watchlist_items" ("user_id", "symbol");
CREATE INDEX IF NOT EXISTS "watchlist_items_user_created_index"
  ON "watchlist_items" ("user_id", "created_at");