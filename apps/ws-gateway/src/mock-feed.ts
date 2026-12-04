/** @arquivo apps/ws-gateway/src/mock-feed.ts @resumo Emite em ciclo o replay de ticks sintéticos. @porque Replays fixos tornam demonstrações e testes reproduzíveis sem Binance/CoinGecko. @modulo M3 Dados ao vivo */
import { marketTicksFixture } from '@pulse/fixtures';
import { type MarketTick, toMarketTick } from './protocol.js';

export class MockTickFeed {
  private index = 0;
  next(): MarketTick {
    const tick = marketTicksFixture[this.index];
    if (!tick) throw new Error('MOCK_TICK_FIXTURE_EMPTY');
    this.index = (this.index + 1) % marketTicksFixture.length;
    return toMarketTick(tick);
  }
}
