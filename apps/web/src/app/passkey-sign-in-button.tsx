/**
 * @arquivo  apps/web/src/app/passkey-sign-in-button.tsx
 * @resumo   Inicia autenticação WebAuthn sem revelar e-mail ou credencial ao app.
 * @porque   O autenticador seleciona uma passkey registrada e Better Auth cria a sessão.
 * @modulo   M6 Formulários e segurança
 */
'use client';

import { useState } from 'react';
import { authClient } from '../lib/auth/auth-client';
import { auditPasskeySignInAction } from './auth-actions';

export function PasskeySignInButton({ callbackURL }: { readonly callbackURL: string }) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  async function signInWithPasskey() {
    setError(undefined);
    setPending(true);
    const result = await authClient.signIn.passkey();
    setPending(false);
    if (result.error) {
      setError('Não foi possível entrar com uma passkey. Tente novamente ou use sua senha.');
      return;
    }
    await auditPasskeySignInAction();
    window.location.assign(callbackURL);
  }
  return (
    <>
      <button disabled={pending} onClick={signInWithPasskey} type="button">
        {pending ? 'Verificando…' : 'Entrar com passkey'}
      </button>
      {error ? (
        <p aria-live="polite" className="error">
          {error}
        </p>
      ) : null}
    </>
  );
}
