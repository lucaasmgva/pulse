/**
 * @arquivo  packages/db/src/seed-admin.ts
 * @resumo   Cria ou promove uma conta administrativa local de forma idempotente.
 * @porque   O papel ADMIN não deve ser inferido por sufixo de e-mail no modo persistido.
 * @modulo   M5 Dados
 */
import { randomUUID } from 'node:crypto';
import { compare, hash } from 'bcryptjs';
import { and, eq } from 'drizzle-orm';
import { accounts, createDatabaseConnection, users } from './index.js';

const databaseUrl = process.env.DATABASE_URL;
const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;
if (!databaseUrl) throw new Error('DATABASE_URL é obrigatória para executar seed:admin.');
if (!email || !password) {
  throw new Error(
    'SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD são obrigatórios para executar seed:admin.',
  );
}

const { close, db } = createDatabaseConnection(databaseUrl);
try {
  const existing = await db.select().from(users).where(eq(users.email, email));
  const user = existing[0]
    ? (
        await db
          .update(users)
          .set({ role: 'ADMIN', updatedAt: new Date() })
          .where(eq(users.id, existing[0].id))
          .returning()
      )[0]
    : (
        await db
          .insert(users)
          .values({ id: randomUUID(), name: 'Pulse Admin', email, role: 'ADMIN' })
          .returning()
      )[0];
  if (!user) throw new Error('Não foi possível criar ou promover o administrador local.');

  const credential = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.userId, user.id), eq(accounts.providerId, 'credential')));
  const passwordHash = await hash(password, 12);
  if (!credential[0]) {
    await db.insert(accounts).values({
      id: randomUUID(),
      userId: user.id,
      providerId: 'credential',
      accountId: user.id,
      password: passwordHash,
    });
  } else if (!(credential[0].password && (await compare(password, credential[0].password)))) {
    await db
      .update(accounts)
      .set({ accountId: user.id, password: passwordHash, updatedAt: new Date() })
      .where(eq(accounts.id, credential[0].id));
  }

  console.log(`Administrador local pronto: ${email}`);
} finally {
  await close();
}
