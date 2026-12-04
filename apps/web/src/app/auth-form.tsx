/**
 * @arquivo  apps/web/src/app/auth-form.tsx
 * @resumo   Renderiza formulários de credencial com feedback de action em React 19.
 * @porque   useActionState preserva erro e estado pendente sem criar estado manual duplicado no cliente.
 * @modulo   M2 React 19
 */
'use client';

import { Button } from '@pulse/ui';
import { useActionState } from 'react';
import type { AuthActionState } from './auth-actions';

interface Props {
  readonly mode: 'sign-in' | 'sign-up';
  readonly action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  readonly next?: string;
}
const initialState: AuthActionState = {};
export function AuthForm({ mode, action, next = '/dashboard' }: Props) {
  // React 19: useActionState conecta a resposta do servidor ao estado do formulário.
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} noValidate>
      <input name="next" type="hidden" value={next} />
      {mode === 'sign-up' ? (
        <label>
          Nome
          <input autoComplete="name" name="name" required />
        </label>
      ) : null}
      <label>
        E-mail
        <input autoComplete="email" name="email" required type="email" />
      </label>
      <label>
        Senha
        <input
          autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
          minLength={8}
          name="password"
          required
          type="password"
        />
      </label>
      {state.error ? (
        <p aria-live="polite" className="error">
          {state.error}
        </p>
      ) : null}
      <Button disabled={pending} type="submit">
        {pending ? 'Processando…' : mode === 'sign-up' ? 'Criar conta' : 'Entrar'}
      </Button>
    </form>
  );
}

export function PasswordResetRequestForm({
  action,
}: {
  readonly action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} noValidate>
      <label>
        E-mail
        <input autoComplete="email" name="email" required type="email" />
      </label>
      {state.error ? <p className="error">{state.error}</p> : null}
      {state.success ? <p aria-live="polite">{state.success}</p> : null}
      <Button disabled={pending} type="submit">
        {pending ? 'Enviando…' : 'Enviar instruções'}
      </Button>
    </form>
  );
}

export function PasswordResetForm({
  action,
  token,
}: {
  readonly action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  readonly token: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} noValidate>
      <input name="token" type="hidden" value={token} />
      <label>
        Nova senha
        <input autoComplete="new-password" minLength={8} name="password" required type="password" />
      </label>
      {state.error ? (
        <p aria-live="polite" className="error">
          {state.error}
        </p>
      ) : null}
      <Button disabled={pending} type="submit">
        {pending ? 'Redefinindo…' : 'Salvar nova senha'}
      </Button>
    </form>
  );
}
