/**
 * @arquivo  apps/web/src/lib/i18n/config.ts
 * @resumo   Declara localidades suportadas e idioma padrão do app web.
 * @porque   A lista central impede rotas e mensagens fora de sincronia.
 * @modulo   M11 Internacionalização
 */
export const locales = ['pt-BR', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'pt-BR';
