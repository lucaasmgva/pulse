/** @arquivo apps/ws-gateway/src/server.ts @resumo Inicializa o feed mock e o gateway HTTP em produção/desenvolvimento. @porque O processo coordena geração, pub/sub e transportes sem vazar detalhes ao app web. @modulo M3 Dados ao vivo */
import { startMarketGateway } from './gateway.js';
import { MockTickFeed } from './mock-feed.js';
import { LocalTickBus, RedisTickBus, type TickBus } from './tick-bus.js';

async function openBus(): Promise<TickBus> {
  if (process.env.MARKET_TICK_BUS === 'local') return new LocalTickBus();
  try {
    return await RedisTickBus.connect(process.env.REDIS_URL ?? 'redis://localhost:6379');
  } catch {
    console.warn('[ws-gateway] Redis indisponível; usando barramento local mock.');
    return new LocalTickBus();
  }
}

const bus = await openBus();
const gateway = await startMarketGateway({
  bus,
  port: Number(process.env.WS_GATEWAY_PORT ?? 3001),
});
const feed = new MockTickFeed();
const interval = setInterval(() => void bus.publish(feed.next()), 1_000);
console.log(`[ws-gateway] mock feed em http://localhost:${gateway.port}`);

async function shutdown(): Promise<void> {
  clearInterval(interval);
  await gateway.close();
  await bus.close();
}
process.once('SIGINT', () => void shutdown().finally(() => process.exit(0)));
process.once('SIGTERM', () => void shutdown().finally(() => process.exit(0)));
