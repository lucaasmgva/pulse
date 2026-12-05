/** @arquivo apps/gql-api/src/server.ts @resumo Inicia a API pública Yoga em processo Node independente. @modulo M8 Camada de API */
import { createServer } from 'node:http';
import { prisma } from './prisma.js';
import { createPulseYoga } from './yoga.js';

const port = Number(process.env.GQL_API_PORT ?? 4000);
const yoga = createPulseYoga({ prisma });
const server = createServer(yoga);

server.listen(port, () => {
  console.log(`Pulse GraphQL API: http://localhost:${port}/graphql`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
