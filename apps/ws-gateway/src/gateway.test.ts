/**
 * @arquivo  apps/ws-gateway/src/gateway.test.ts
 * @resumo   Exercita entrega SSE do gateway contra barramento local.
 * @porque   O contrato do transporte precisa ser verificável antes do cliente React depender dele.
 * @modulo   M3 Dados ao vivo
 */
import { describe, expect, it } from 'vitest';
import { startMarketGateway } from './gateway.js';
import { toMarketTick } from './protocol.js';
import { LocalTickBus } from './tick-bus.js';

describe('market gateway', () => {
  it('streams ticks over SSE', async () => {
    const bus = new LocalTickBus();
    const gateway = await startMarketGateway({ bus, port: 0 });
    const controller = new AbortController();
    try {
      const response = await fetch(`http://127.0.0.1:${gateway.port}/events`, {
        signal: controller.signal,
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error('SSE_BODY_UNAVAILABLE');
      await bus.publish(
        toMarketTick({ symbol: 'BTC', priceUsd: 100, emittedAt: '2026-12-04T00:00:00.000Z' }),
      );
      let payload = '';
      while (!payload.includes('market.tick')) {
        const result = await reader.read();
        payload += new TextDecoder().decode(result.value);
      }
      expect(payload).toContain('market.tick');
    } finally {
      controller.abort();
      await gateway.close();
      await bus.close();
    }
  });
});
