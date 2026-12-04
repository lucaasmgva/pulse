/**
 * @arquivo  apps/web/src/app/google-sign-in-button.tsx
 * @resumo   Inicia o redirecionamento OAuth Google pelo cliente Better Auth.
 * @porque   O callback é chamado pelo Google após autenticação, não manualmente pelo usuário.
 * @modulo   M6 Formulários e segurança
 */
'use client';

import { authClient } from '../lib/auth/auth-client';

export function GoogleSignInButton({ callbackURL }: { readonly callbackURL: string }) {
  return (
    <button
      onClick={() => authClient.signIn.social({ provider: 'google', callbackURL })}
      type="button"
    >
      Continuar com Google
    </button>
  );
}
