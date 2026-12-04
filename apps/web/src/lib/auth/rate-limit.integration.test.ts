/**
 * @arquivo  apps/web/src/lib/auth/rate-limit.integration.test.ts
 * @resumo   Confirma que Redis bloqueia a tentativa que excede a janela configurada.
 * @porque   O limitador precisa ser verificado contra o Redis real, não por mock em memória.
 * @modulo   M6 Formulários e segurança
 */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { enforceAuthRateLimit, resetAuthRateLimitForTest } from './rate-limit';

const integration = process.env.REDIS_URL || process.env.DATABASE_URL ? describe : describe.skip;

integration('auth rate limit', () => {
  it('blocks the attempt above the configured Redis window', async () => {
    const identity = `rate-limit-${randomUUID()}`;
    try {
      await enforceAuthRateLimit({ bucket: 'sign-in', identity, limit: 2, windowSeconds: 60 });
      await enforceAuthRateLimit({ bucket: 'sign-in', identity, limit: 2, windowSeconds: 60 });
      await expect(
        enforceAuthRateLimit({ bucket: 'sign-in', identity, limit: 2, windowSeconds: 60 }),
      ).rejects.toThrow('RATE_LIMITED');
    } finally {
      await resetAuthRateLimitForTest(identity);
    }
  });
});
