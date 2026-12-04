/**
 * @arquivo  packages/validators/src/index.ts
 * @resumo   Centraliza contratos Zod para as entradas expostas por Server Actions e APIs.
 * @porque   A validação fica independente do framework e evita aceitar dados de formulário como confiáveis.
 * @antes    Formulários frequentemente validavam só no cliente e permitiam dados inválidos no servidor.
 * @agora    Um contrato compartilhado devolve erros previsíveis e tipados para cada adaptador.
 * @modulo   M6 Formulários e segurança
 */
import { z } from 'zod';

export const roleSchema = z.enum(['USER', 'PRO', 'ADMIN']);
export type Role = z.infer<typeof roleSchema>;

export const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Informe pelo menos 2 caracteres.').max(80),
  email: z
    .string()
    .trim()
    .email('Informe um e-mail válido.')
    .transform((email) => email.toLowerCase()),
  password: z.string().min(8, 'Use ao menos 8 caracteres.').max(128),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Informe um e-mail válido.')
    .transform((email) => email.toLowerCase()),
  password: z.string().min(8, 'Senha inválida.').max(128),
});
export type SignInInput = z.infer<typeof signInSchema>;

/**
 * Símbolos são identificadores de mercado, não texto livre. A existência no
 * catálogo é conferida na camada de domínio, pois este pacote não depende de fixtures.
 */
export const marketSymbolSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'Informe um símbolo.')
  .max(20, 'O símbolo deve ter no máximo 20 caracteres.')
  .regex(/^[A-Z0-9.-]+$/, 'O símbolo contém caracteres inválidos.');
export type MarketSymbol = z.infer<typeof marketSymbolSchema>;

export const walletIdSchema = z.uuid('Identificador de carteira inválido.');

export const createWalletSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da carteira.').max(80),
  baseCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Use uma moeda ISO de 3 letras.')
    .default('USD'),
});
export type CreateWalletInput = z.infer<typeof createWalletSchema>;

export const holdingSchema = z.object({
  quantity: z.number().finite().positive('A quantidade deve ser maior que zero.'),
  averageCostUsd: z.number().finite().min(0, 'O custo médio não pode ser negativo.'),
});
export type HoldingInput = z.infer<typeof holdingSchema>;
