/**
 * @arquivo  packages/db/src/index.ts
 * @resumo   Cria a conexão Drizzle somente quando o adaptador real recebe DATABASE_URL.
 * @porque   Mock-first não deve tentar conectar em Postgres ao importar um módulo de domínio.
 * @modulo   M5 Dados
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

export function createDatabase(databaseUrl: string) {
  const client = postgres(databaseUrl, { max: 1 });
  return drizzle({ client, schema });
}

/** Cria conexão de vida curta para CLIs e testes que precisam fechar o pool explicitamente. */
export function createDatabaseConnection(databaseUrl: string) {
  const client = postgres(databaseUrl, { max: 1 });
  return {
    db: drizzle({ client, schema }),
    close: () => client.end({ timeout: 5 }),
  };
}

export * from './schema.js';
