/**
 * @arquivo  apps/web/src/app/coins/indicator-atoms.ts
 * @resumo   Declara os estados atômicos dos indicadores ligados no gráfico.
 * @porque   Jotai mantém cada preferência independente sem transformar o gráfico em uma store global monolítica.
 * @antes    Um único useState de objeto causava atualizações acopladas e prop drilling.
 * @agora    Cada controle assina somente o átomo que lê; o Provider local isola página e modal.
 * @modulo   M4 Estado no cliente
 */
import { atom } from 'jotai';

export const movingAverageEnabledAtom = atom(true);
export const bollingerEnabledAtom = atom(true);
export const rsiEnabledAtom = atom(true);
