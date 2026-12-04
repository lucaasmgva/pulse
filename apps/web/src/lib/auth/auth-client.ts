/**
 * @arquivo  apps/web/src/lib/auth/auth-client.ts
 * @resumo   Expõe o cliente Better Auth para futuros fluxos interativos OAuth e passkeys.
 * @porque   Componentes cliente não podem importar o módulo Node/Drizzle do servidor.
 * @modulo   M6 Formulários e segurança
 */
'use client';

import { passkeyClient } from '@better-auth/passkey/client';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({ plugins: [passkeyClient()] });
