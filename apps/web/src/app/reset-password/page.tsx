/** @arquivo apps/web/src/app/reset-password/page.tsx @resumo Define uma nova senha a partir de token temporário Better Auth. @porque O token vem apenas do link enviado por e-mail e é consumido uma única vez. @modulo M6 Formulários e segurança */
import Link from 'next/link';
import { resetPasswordAction } from '../auth-actions';
import { PasswordResetForm } from '../auth-form';

export default async function ResetPasswordPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly error?: string; readonly token?: string }>;
}) {
  const { error, token } = await searchParams;
  if (error || !token) {
    return (
      <main>
        <h1>Link inválido</h1>
        <p>O link expirou ou já foi utilizado.</p>
        <Link href="/forgot-password">Solicitar outro link</Link>
      </main>
    );
  }
  return (
    <main>
      <h1>Escolha uma nova senha</h1>
      <PasswordResetForm action={resetPasswordAction} token={token} />
    </main>
  );
}
