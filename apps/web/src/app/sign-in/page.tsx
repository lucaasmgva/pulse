/** @arquivo apps/web/src/app/sign-in/page.tsx @resumo Entrada local de sessão. @porque A rota é pública e recebe retorno seguro para páginas protegidas. @modulo M6 Formulários e segurança */
import Link from 'next/link';
import { signInAction } from '../auth-actions';
import { AuthForm } from '../auth-form';
import { GoogleSignInButton } from '../google-sign-in-button';
import { PasskeySignInButton } from '../passkey-sign-in-button';
export default async function SignInPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly next?: string }>;
}) {
  const next = (await searchParams).next;
  return (
    <main>
      <h1>Entrar</h1>
      <p>Entre com e-mail e senha, passkey ou, quando configurado, com sua conta Google.</p>
      <AuthForm action={signInAction} mode="sign-in" next={next ?? '/dashboard'} />
      <p aria-hidden="true">ou</p>
      <PasskeySignInButton callbackURL={next ?? '/dashboard'} />
      {process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? (
        <>
          <p aria-hidden="true">ou</p>
          <GoogleSignInButton callbackURL={next ?? '/dashboard'} />
        </>
      ) : null}
      <p>
        Sem conta? <Link href="/sign-up">Crie uma.</Link>
      </p>
      <p>
        Esqueceu a senha? <Link href="/forgot-password">Redefina-a.</Link>
      </p>
    </main>
  );
}
