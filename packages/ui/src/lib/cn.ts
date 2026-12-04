/**
 * @arquivo  packages/ui/src/lib/cn.ts
 * @resumo   Combina classes condicionais e resolve conflitos utilitários do Tailwind.
 * @porque   Componentes compostos precisam aceitar extensão de estilo sem ordem acidental de classes.
 * @modulo   M3 CSS moderno
 */
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
