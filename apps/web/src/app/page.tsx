/** @arquivo apps/web/src/app/page.tsx @resumo Página inicial mínima do Pulse. @porque Oferece entrada local para o fluxo de autenticação da F2. @modulo M2 React 19 */
import Link from 'next/link';
export default function HomePage() {
  return (
    <main>
      <p>Pulse / F2</p>
      <h1>Visualize. Simule. Aprenda.</h1>
      <p>Não é recomendação financeira.</p>
      <p>
        <Link href="/sign-up">Criar conta local</Link> · <Link href="/sign-in">Entrar</Link>
      </p>
    </main>
  );
}
