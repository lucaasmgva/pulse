/** @arquivo apps/web/src/app/admin/page.tsx @resumo Demonstra rota protegida por RBAC Admin. @porque Middleware verifica sessão; a página verifica autorização para impedir escalonamento por URL. @modulo M6 Formulários e segurança */
import { redirect } from 'next/navigation';
import { hasRole } from '../../lib/auth/rbac';
import { getPulseSession } from '../../lib/auth/session';
export default async function AdminPage() {
  const session = await getPulseSession();
  if (!session) redirect('/sign-in?next=/admin');
  if (!hasRole(session.user.role, 'ADMIN')) redirect('/dashboard');
  return (
    <main>
      <h1>Administração</h1>
      <p>RBAC confirmado para {session.user.email}.</p>
    </main>
  );
}
