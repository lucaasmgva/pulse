/**
 * @arquivo  apps/web/src/lib/auth/rate-limit.ts
 * @resumo   Limita tentativas de autenticação usando contadores com expiração no Redis.
 * @porque   Login, cadastro e reset são alvos de enumeração e força bruta.
 * @modulo   M6 Formulários e segurança
 */
import { createClient } from 'redis';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const client = createClient({ url: redisUrl });
let connection: Promise<unknown> | undefined;

async function redis() {
  connection ??= client.connect();
  await connection;
  return client;
}

export async function enforceAuthRateLimit(input: {
  readonly bucket: 'sign-in' | 'sign-up' | 'password-reset';
  readonly identity: string;
  readonly limit?: number;
  readonly windowSeconds?: number;
}): Promise<void> {
  const limit = input.limit ?? 5;
  const windowSeconds = input.windowSeconds ?? 15 * 60;
  const key = `pulse:auth-rate-limit:${input.bucket}:${input.identity.toLowerCase()}`;
  try {
    const store = await redis();
    const attempts = await store.incr(key);
    if (attempts === 1) await store.expire(key, windowSeconds);
    if (attempts > limit) throw new Error('RATE_LIMITED');
  } catch (error) {
    if (error instanceof Error && error.message === 'RATE_LIMITED') throw error;
    throw new Error('RATE_LIMIT_UNAVAILABLE');
  }
}

export async function resetAuthRateLimitForTest(identity: string): Promise<void> {
  const store = await redis();
  const keys = await store.keys(`pulse:auth-rate-limit:*:${identity.toLowerCase()}`);
  if (keys.length) await store.del(keys);
}
