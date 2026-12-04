-- @arquivo  packages/db/drizzle/0005_wallet_holdings_constraints.sql
-- @resumo   Garante identidade única de carteiras e posições dentro do mesmo titular.
-- @porque   A API idempotente precisa de constraints no banco, não apenas de verificações na aplicação.
CREATE UNIQUE INDEX IF NOT EXISTS "wallets_user_name_unique"
  ON "wallets" ("user_id", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "holdings_wallet_symbol_unique"
  ON "holdings" ("wallet_id", "symbol");