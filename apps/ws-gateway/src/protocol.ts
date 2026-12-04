/**
 * @arquivo  apps/ws-gateway/src/protocol.ts
 * @resumo   Define o envelope serializável enviado por SSE e WebSocket.
 * @porque   Um único protocolo evita divergência entre os dois transportes e deixa o cliente independente do servidor.
 * @antes    Cada endpoint costumava devolver um JSON semelhante, mas incompatível em detalhes.
 * @agora    O tipo explícito pode ser compartilhado por testes e por futuros adaptadores reais.
 * @modulo   M3 Dados ao vivo
 */
export interface MarketTick {
  readonly type: 'market.tick';
  readonly symbol: string;
  readonly priceUsd: number;
  readonly emittedAt: string;
}

export function toMarketTick(input: Omit<MarketTick, 'type'>): MarketTick {
  return { type: 'market.tick', ...input };
}
