/**
 * @arquivo  apps/web/src/lib/market/live-store.ts
 * @resumo   Mantém apenas o último tick por símbolo recebido pelo gateway SSE.
 * @porque   Zustand atualiza componentes que selecionam um preço sem re-renderizar o dashboard inteiro a cada evento.
 * @antes    Estado de preço em Context frequentemente re-renderizava toda a árvore consumidora.
 * @agora    Seletores atômicos mantêm o fluxo de streaming isolado do snapshot RSC inicial.
 * @modulo   M3 Dados ao vivo
 */
'use client';

import { create } from 'zustand';

export interface LiveMarketTick {
  readonly symbol: string;
  readonly priceUsd: number;
  readonly emittedAt: string;
}
interface LiveMarketState {
  readonly ticks: Readonly<Record<string, LiveMarketTick>>;
  readonly connection: 'connecting' | 'disabled' | 'live' | 'offline';
  receiveTick(tick: LiveMarketTick): void;
  setConnection(connection: LiveMarketState['connection']): void;
}

export const useLiveMarketStore = create<LiveMarketState>((set) => ({
  ticks: {},
  connection: 'connecting',
  receiveTick: (tick) => set((state) => ({ ticks: { ...state.ticks, [tick.symbol]: tick } })),
  setConnection: (connection) => set({ connection }),
}));
