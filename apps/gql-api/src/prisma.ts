/** @arquivo apps/gql-api/src/prisma.ts @resumo Constrói Prisma 7 com adapter pg explícito. @modulo M8 Camada de API */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

const databaseUrl =
  process.env.DATABASE_URL ?? 'postgresql://pulse:pulse_local_only@localhost:5432/pulse';

export const prisma = new PrismaClient({ adapter: new PrismaPg(databaseUrl) });
