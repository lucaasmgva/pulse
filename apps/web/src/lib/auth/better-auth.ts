/**
 * @arquivo  apps/web/src/lib/auth/better-auth.ts
 * @resumo   Configura o Better Auth sobre o schema Drizzle plural existente.
 * @porque   Handlers HTTP, OAuth e passkeys compartilham uma única fonte oficial de sessão.
 * @modulo   M6 Formulários e segurança
 */
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { passkey } from '@better-auth/passkey';
import { accounts, createDatabase, passkeys, sessions, users, verifications } from '@pulse/db';
import { compare, hash } from 'bcryptjs';
import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { auditAuth } from './audit';
import { sendPasswordResetEmail } from './mail';

const localDatabaseUrl = 'postgresql://pulse:pulse_local_only@localhost:5432/pulse';
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const auth = betterAuth({
  database: drizzleAdapter(createDatabase(process.env.DATABASE_URL ?? localDatabaseUrl), {
    provider: 'pg',
    usePlural: true,
    schema: { users, sessions, accounts, verifications, passkeys },
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
  emailAndPassword: {
    enabled: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({ email: user.email, name: user.name, url });
      await auditAuth('PASSWORD_RESET_REQUESTED', { userId: user.id, email: user.email });
    },
    onPasswordReset: async ({ user }) => {
      await auditAuth('PASSWORD_RESET_COMPLETED', { userId: user.id, email: user.email });
    },
    password: {
      hash: (password) => hash(password, 12),
      verify: ({ hash: passwordHash, password }) => compare(password, passwordHash),
    },
  },
  socialProviders:
    googleClientId && googleClientSecret
      ? { google: { clientId: googleClientId, clientSecret: googleClientSecret } }
      : {},
  user: {
    additionalFields: {
      role: { type: 'string', defaultValue: 'USER', input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await auditAuth('SIGN_UP', { userId: user.id, email: user.email });
        },
      },
    },
  },
  advanced: {
    database: { generateId: 'uuid' },
  },
  plugins: [
    passkey({
      rpID: 'localhost',
      rpName: 'Pulse Local',
      origin: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
      authenticatorSelection: { userVerification: 'required' },
      registration: {
        afterVerification: async ({ user }) => {
          await auditAuth('PASSKEY_REGISTERED', { userId: user.id });
        },
      },
    }),
    nextCookies(),
  ],
});
