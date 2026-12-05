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
export const updateWalletSchema = createWalletSchema;
export type UpdateWalletInput = z.infer<typeof updateWalletSchema>;

export const ownedCollectionListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).max(500).optional(),
});
export const watchlistListQuerySchema = ownedCollectionListQuerySchema;
export const walletListQuerySchema = ownedCollectionListQuerySchema;

export const holdingSchema = z.object({
  quantity: z.number().finite().positive('A quantidade deve ser maior que zero.'),
  averageCostUsd: z.number().finite().min(0, 'O custo médio não pode ser negativo.'),
});
export type HoldingInput = z.infer<typeof holdingSchema>;
export const holdingMutationSchema = z.object({
  walletId: walletIdSchema,
  symbol: marketSymbolSchema,
  holding: holdingSchema,
});

export const alertIdSchema = z.uuid('Identificador de alerta inválido.');
export const alertConditionSchema = z.enum(['ABOVE', 'BELOW']);
export type AlertCondition = z.infer<typeof alertConditionSchema>;

export const createAlertSchema = z.object({
  symbol: marketSymbolSchema,
  condition: alertConditionSchema,
  threshold: z.number().finite().nonnegative('O limite não pode ser negativo.'),
});
export type CreateAlertInput = z.infer<typeof createAlertSchema>;

export const updateAlertSchema = createAlertSchema.extend({ active: z.boolean() });
export type UpdateAlertInput = z.infer<typeof updateAlertSchema>;

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().trim().min(1).max(4096),
  provider: z.enum(['MOCK', 'FCM']).default('MOCK'),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export const alertTickSchema = z.object({
  symbol: marketSymbolSchema,
  priceUsd: z.number().finite().nonnegative(),
  observedAt: z.coerce.date().optional(),
});

export const alertListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).max(500).optional(),
});

export const scenarioIdSchema = z.uuid('Identificador de cenário inválido.');

const scenarioAllocationSchema = z.object({
  symbol: marketSymbolSchema,
  allocationPercent: z.number().finite().positive().max(100),
});

export const scenarioPayloadSchema = z
  .object({
    initialCapitalUsd: z.number().finite().positive().max(1_000_000_000),
    horizonDays: z.number().int().min(1).max(3650),
    allocations: z.array(scenarioAllocationSchema).min(1).max(50),
  })
  .superRefine((payload, context) => {
    const symbols = new Set(payload.allocations.map((allocation) => allocation.symbol));
    if (symbols.size !== payload.allocations.length) {
      context.addIssue({ code: 'custom', path: ['allocations'], message: 'Símbolos duplicados.' });
    }
    const total = payload.allocations.reduce(
      (sum, allocation) => sum + allocation.allocationPercent,
      0,
    );
    if (Math.abs(total - 100) > 0.0001) {
      context.addIssue({
        code: 'custom',
        path: ['allocations'],
        message: 'A alocação deve somar 100%.',
      });
    }
  });
export type ScenarioPayload = z.infer<typeof scenarioPayloadSchema>;

export const createScenarioSchema = z.object({
  name: z.string().trim().min(1).max(120),
  payload: scenarioPayloadSchema,
  published: z.boolean().default(false),
});
export type CreateScenarioInput = z.infer<typeof createScenarioSchema>;

export const updateScenarioSchema = createScenarioSchema;
export type UpdateScenarioInput = z.infer<typeof updateScenarioSchema>;

export const scenarioListQuerySchema = alertListQuerySchema;

export const adminUserListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).max(500).optional(),
  role: roleSchema.optional(),
});

export const authAuditEventSchema = z.enum([
  'SIGN_UP',
  'SIGN_IN_SUCCESS',
  'SIGN_IN_FAILURE',
  'SIGN_OUT',
  'PASSWORD_RESET_REQUESTED',
  'PASSWORD_RESET_COMPLETED',
  'PASSKEY_REGISTERED',
  'PASSKEY_REMOVED',
  'PASSKEY_SIGN_IN_SUCCESS',
]);
export type AuthAuditEvent = z.infer<typeof authAuditEventSchema>;

export const adminAuditLogListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).max(500).optional(),
  event: authAuditEventSchema.optional(),
});
