/**
 * @arquivo  apps/web/src/app/settings/security/passkey-manager.tsx
 * @resumo   Lista, cadastra e remove somente passkeys da sessão atual pelo cliente Better Auth.
 * @porque   O protocolo WebAuthn exige interação direta do navegador com o autenticador.
 * @modulo   M6 Formulários e segurança
 */
'use client';

import { useState } from 'react';
import { authClient } from '../../../lib/auth/auth-client';
import { auditPasskeyRemovalAction } from '../../auth-actions';

export function PasskeyManager() {
  const { data: passkeys, isPending, refetch } = authClient.useListPasskeys();
  const [message, setMessage] = useState<string>();
  const [pending, setPending] = useState(false);
  async function addPasskey() {
    setMessage(undefined);
    setPending(true);
    const result = await authClient.passkey.addPasskey({ name: 'Minha passkey' });
    setPending(false);
    if (result.error) {
      setMessage(
        'Não foi possível cadastrar a passkey. Confirme o Windows Hello e tente novamente.',
      );
      return;
    }
    setMessage('Passkey cadastrada com sucesso.');
    await refetch();
  }
  async function deletePasskey(id: string) {
    setMessage(undefined);
    setPending(true);
    const result = await authClient.$fetch('/passkey/delete-passkey', {
      method: 'POST',
      body: { id },
    });
    setPending(false);
    if (result.error) {
      setMessage('Não foi possível remover esta passkey.');
      return;
    }
    await auditPasskeyRemovalAction();
    setMessage('Passkey removida.');
    await refetch();
  }
  return (
    <section aria-labelledby="passkeys-title">
      <h2 id="passkeys-title">Passkeys cadastradas</h2>
      <button disabled={pending} onClick={addPasskey} type="button">
        {pending ? 'Aguardando autenticador…' : 'Cadastrar passkey'}
      </button>
      {message ? <p aria-live="polite">{message}</p> : null}
      {isPending ? <p>Carregando passkeys…</p> : null}
      {!isPending && !passkeys?.length ? <p>Nenhuma passkey cadastrada.</p> : null}
      <ul>
        {passkeys?.map((passkey) => (
          <li key={passkey.id}>
            <strong>{passkey.name || 'Passkey sem nome'}</strong>{' '}
            <span>({passkey.deviceType})</span>{' '}
            <button disabled={pending} onClick={() => deletePasskey(passkey.id)} type="button">
              Remover
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
