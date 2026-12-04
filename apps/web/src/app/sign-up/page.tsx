/** @arquivo apps/web/src/app/sign-up/page.tsx @resumo Cadastro local com validação de servidor. @porque O primeiro boot precisa demonstrar o fluxo real sem provedor externo. @modulo M6 Formulários e segurança */
import Link from 'next/link';
import { signUpAction } from '../auth-actions';
import { AuthForm } from '../auth-form';
export default function SignUpPage() {
  return (
    <main>
      <h1>Criar conta</h1>
      <p>
        Use <span className="mono">@admin.pulse.local</span> ou{' '}
        <span className="mono">@pro.pulse.local</span> para demonstrar RBAC no mock.
      </p>
      <AuthForm action={signUpAction} mode="sign-up" />
      <p>
        Já possui conta? <Link href="/sign-in">Entre.</Link>
      </p>
    </main>
  );
}
