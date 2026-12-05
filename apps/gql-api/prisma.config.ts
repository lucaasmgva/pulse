/** @arquivo apps/gql-api/prisma.config.ts @resumo Configura Prisma 7 sobre o PostgreSQL local existente. @modulo M8 Camada de API */
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://pulse:pulse_local_only@localhost:5432/pulse',
  },
});
