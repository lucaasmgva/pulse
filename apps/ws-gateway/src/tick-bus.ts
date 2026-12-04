/**
 * @arquivo  apps/ws-gateway/src/tick-bus.ts
 * @resumo   Abstrai a publicação/assinatura de ticks entre Redis e um fallback local.
 * @porque   O dashboard mock-first precisa continuar demonstrável se Redis local ainda estiver inicializando.
 * @antes    Servidores frequentemente acoplavam conexão Redis, HTTP e WebSocket num módulo difícil de testar.
 * @agora    O barramento é uma dependência pequena, testável e substituível; Redis é usado quando disponível.
 * @modulo   M3 Dados ao vivo
 */
import { EventEmitter } from 'node:events';
import { createClient, type RedisClientType } from 'redis';
import type { MarketTick } from './protocol.js';

export interface TickBus {
  publish(tick: MarketTick): Promise<void>;
  subscribe(listener: (tick: MarketTick) => void): Promise<() => Promise<void>>;
  close(): Promise<void>;
}

export class LocalTickBus implements TickBus {
  private readonly events = new EventEmitter();
  async publish(tick: MarketTick): Promise<void> {
    this.events.emit('tick', tick);
  }
  async subscribe(listener: (tick: MarketTick) => void): Promise<() => Promise<void>> {
    this.events.on('tick', listener);
    return async () => {
      this.events.off('tick', listener);
    };
  }
  async close(): Promise<void> {
    this.events.removeAllListeners();
  }
}

const channel = 'pulse:market:ticks';
export class RedisTickBus implements TickBus {
  private constructor(
    private readonly publisher: RedisClientType,
    private readonly subscriber: RedisClientType,
  ) {}

  static async connect(url: string): Promise<RedisTickBus> {
    const publisher = createClient({ url });
    const subscriber = publisher.duplicate();
    await Promise.all([publisher.connect(), subscriber.connect()]);
    return new RedisTickBus(publisher, subscriber);
  }
  async publish(tick: MarketTick): Promise<void> {
    await this.publisher.publish(channel, JSON.stringify(tick));
  }
  async subscribe(listener: (tick: MarketTick) => void): Promise<() => Promise<void>> {
    await this.subscriber.subscribe(channel, (raw) => {
      try {
        const tick = JSON.parse(raw) as MarketTick;
        if (tick.type === 'market.tick' && Number.isFinite(tick.priceUsd)) listener(tick);
      } catch {
        // ARMADILHA: uma mensagem inválida não deve derrubar todo o feed conectado.
      }
    });
    return async () => this.subscriber.unsubscribe(channel);
  }
  async close(): Promise<void> {
    await Promise.all([this.publisher.close(), this.subscriber.close()]);
  }
}
