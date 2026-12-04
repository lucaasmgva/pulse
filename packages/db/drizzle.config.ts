/**
 * @arquivo  packages/db/drizzle.config.ts
 * @resumo   Configura geração e aplicação de migrations PostgreSQL pelo Drizzle Kit.
 * @porque   A URL é lida somente do ambiente, mantendo segredos fora do controle de versão.
 * @modulo   M5 Dados
 */
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://pulse:pulse_local_only@localhost:5432/pulse',
  },
});
