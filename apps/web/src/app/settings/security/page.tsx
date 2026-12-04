/** @arquivo apps/web/src/app/settings/security/page.tsx @resumo Área autenticada para gerenciar passkeys WebAuthn. @porque Somente o titular da sessão pode adicionar ou remover suas credenciais. @modulo M6 Formulários e segurança */
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPulseSession } from '../../../lib/auth/session';
import { PasskeyManager } from './passkey-manager';

export default async function SecurityPage() {
  const session = await getPulseSession();
  if (!session) redirect('/sign-in?next=/settings/security');
  return (
    <main>
      <h1>Segurança</h1>
      <p>
        Cadastre uma passkey do Windows Hello, celular ou chave de segurança para entrar sem senha.
      </p>
      <PasskeyManager />
      <p>
        <Link href="/dashboard">Voltar ao dashboard</Link>
      </p>
    </main>
  );
}
