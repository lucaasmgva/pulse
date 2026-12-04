/** @arquivo apps/web/src/app/forgot-password/page.tsx @resumo Solicita link local de redefinição de senha. @porque A mensagem neutra evita enumeração de contas. @modulo M6 Formulários e segurança */
import Link from 'next/link';
import { requestPasswordResetAction } from '../auth-actions';
import { PasswordResetRequestForm } from '../auth-form';

export default function ForgotPasswordPage() {
  return (
    <main>
      <h1>Redefinir senha</h1>
      <p>Informe seu e-mail. Se existir uma conta, enviaremos instruções de redefinição.</p>
      <PasswordResetRequestForm action={requestPasswordResetAction} />
      <p>
        <Link href="/sign-in">Voltar para entrar</Link>
      </p>
    </main>
  );
}
