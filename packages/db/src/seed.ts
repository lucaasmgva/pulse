/**
 * @arquivo  packages/db/src/seed.ts
 * @resumo   Insere flags iniciais no Postgres real de desenvolvimento.
 * @porque   Seeds são explícitos e opt-in; mocks não devem depender de banco disponível.
 * @modulo   M5 Dados
 */
import { createDatabaseConnection, featureFlags } from './index.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL é obrigatória para executar seed.');
const { close, db } = createDatabaseConnection(url);
try {
  await db
    .insert(featureFlags)
    .values([
      { key: 'ai-explainer', description: 'Explicações de movimentos com IA.', enabled: false },
    ])
    .onConflictDoNothing();
} finally {
  await close();
}
