/**
 * @arquivo  apps/web/src/app/auth-actions.ts
 * @resumo   Executa cadastro, login e logout pela API oficial Better Auth.
 * @porque   Server Actions preservam validação no servidor e deixam Better Auth escrever o cookie oficial.
 * @antes    Um endpoint REST separado frequentemente duplicava serialização e validação de formulário.
 * @agora    A action recebe FormData, valida no servidor e revalida a rota de destino em um fluxo coeso.
 * @modulo   M2 React 19
 */
'use server';

import { signInSchema, signUpSchema } from '@pulse/validators';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auditAuth } from '../lib/auth/audit';
import { auth } from '../lib/auth/better-auth';
import { enforceAuthRateLimit } from '../lib/auth/rate-limit';

export interface AuthActionState {
  readonly error?: string;
  readonly success?: string;
}

function formValue(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}
function nextPath(formData: FormData): string {
  const value = formValue(formData, 'next');
  return value.startsWith('/') && !value.startsWith('//') ? value : '/dashboard';
}
function rateLimitMessage(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  if (error.message === 'RATE_LIMITED')
    return 'Muitas tentativas. Aguarde 15 minutos e tente novamente.';
  if (error.message === 'RATE_LIMIT_UNAVAILABLE')
    return 'Proteção temporariamente indisponível. Tente novamente em instantes.';
  return null;
}
export async function signUpAction(
  _: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    name: formValue(formData, 'name'),
    email: formValue(formData, 'email'),
    password: formValue(formData, 'password'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' };
  try {
    await enforceAuthRateLimit({ bucket: 'sign-up', identity: parsed.data.email });
    await auth.api.signUpEmail({
      body: { ...parsed.data, callbackURL: nextPath(formData) },
      headers: await headers(),
    });
  } catch (error) {
    const message = rateLimitMessage(error);
    if (message) return { error: message };
    return { error: 'Não foi possível criar a conta com estes dados.' };
  }
  redirect(nextPath(formData));
}

export async function signInAction(
  _: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formValue(formData, 'email'),
    password: formValue(formData, 'password'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' };
  try {
    await enforceAuthRateLimit({ bucket: 'sign-in', identity: parsed.data.email });
    await auth.api.signInEmail({
      body: { ...parsed.data, callbackURL: nextPath(formData) },
      headers: await headers(),
    });
    await auditAuth('SIGN_IN_SUCCESS', { email: parsed.data.email });
  } catch (error) {
    const message = rateLimitMessage(error);
    if (message) return { error: message };
    await auditAuth('SIGN_IN_FAILURE', { email: parsed.data.email });
    return { error: 'E-mail ou senha inválidos.' };
  }
  redirect(nextPath(formData));
}

export async function signOutAction(): Promise<void> {
  const session = await auth.api.getSession({ headers: await headers() });
  await auth.api.signOut({ headers: await headers() });
  if (session) await auditAuth('SIGN_OUT', { userId: session.user.id, email: session.user.email });
  redirect('/');
}

export async function requestPasswordResetAction(
  _: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signInSchema
    .pick({ email: true })
    .safeParse({ email: formValue(formData, 'email') });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? 'Informe um e-mail válido.' };
  try {
    await enforceAuthRateLimit({ bucket: 'password-reset', identity: parsed.data.email, limit: 3 });
    await auth.api.requestPasswordReset({
      body: {
        email: parsed.data.email,
        redirectTo: `${process.env.BETTER_AUTH_URL ?? 'http://localhost:3000'}/reset-password`,
      },
      headers: await headers(),
    });
  } catch (error) {
    const message = rateLimitMessage(error);
    if (message) return { error: message };
  }
  return { success: 'Se existir uma conta para este e-mail, enviaremos as instruções.' };
}

export async function resetPasswordAction(
  _: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = formValue(formData, 'password');
  const token = formValue(formData, 'token');
  if (password.length < 8 || password.length > 128)
    return { error: 'Use uma senha entre 8 e 128 caracteres.' };
  if (!token) return { error: 'Este link de redefinição é inválido ou expirou.' };
  try {
    await auth.api.resetPassword({
      body: { newPassword: password, token },
      headers: await headers(),
    });
  } catch {
    return { error: 'Este link de redefinição é inválido ou expirou.' };
  }
  redirect('/sign-in?reset=success');
}

export async function auditPasskeyRemovalAction(): Promise<void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return;
  await auditAuth('PASSKEY_REMOVED', { userId: session.user.id, email: session.user.email });
}

export async function auditPasskeySignInAction(): Promise<void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return;
  await auditAuth('PASSKEY_SIGN_IN_SUCCESS', {
    userId: session.user.id,
    email: session.user.email,
  });
}
