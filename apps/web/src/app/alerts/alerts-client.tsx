/** @arquivo apps/web/src/app/alerts/alerts-client.tsx @resumo UI otimista, tick e notificações locais. @modulo M9 Carteira e alertas */
'use client';

import { publicMarketQuotesFixture } from '@pulse/fixtures';
import { atom, useAtom } from 'jotai';
import { startTransition, useActionState, useEffect, useOptimistic, useState } from 'react';
import { type AlertOptimisticOperation, projectAlerts } from '../../lib/alerts/optimistic';
import { trpcClient } from '../../lib/trpc/client';
import { type AlertActionState, type AlertView, mutateAlertAction } from './actions';

const activeOnlyAtom = atom(false);
export function AlertsClient({ initialState }: { readonly initialState: AlertActionState }) {
  const [state, action, pending] = useActionState(mutateAlertAction, initialState);
  const [notificationStatus, setNotificationStatus] = useState('Notificações desativadas');
  const [optimistic, applyOptimistic] = useOptimistic(state.alerts, projectAlerts);
  const [activeOnly, setActiveOnly] = useAtom(activeOnlyAtom);
  useEffect(() => {
    if (
      !state.notification ||
      !('serviceWorker' in navigator) ||
      Notification.permission !== 'granted'
    )
      return;
    void navigator.serviceWorker.ready.then((registration) => {
      registration.active?.postMessage({ type: 'PULSE_NOTIFICATION', ...state.notification });
    });
  }, [state.notification]);
  const visible = activeOnly ? optimistic.filter((alert) => alert.active) : optimistic;
  function submit(formData: FormData, operation: AlertOptimisticOperation) {
    startTransition(() => {
      applyOptimistic(operation);
      action(formData);
    });
  }
  async function enableNotifications() {
    if (!('serviceWorker' in navigator) || !('Notification' in window)) {
      setNotificationStatus('Este navegador não suporta notificações.');
      return;
    }
    await navigator.serviceWorker.register('/sw.js');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      setNotificationStatus('Permissão não concedida; o aviso continuará na tela.');
      return;
    }
    const endpoint = `mock://${location.host}/${crypto.randomUUID()}`;
    await trpcClient.alerts.subscribe.mutate({ endpoint, provider: 'MOCK' });
    setNotificationStatus('Notificações mock ativadas.');
  }
  return (
    <section className="portfolio-stack">
      <form
        action={(formData) =>
          submit(formData, {
            type: 'add',
            alert: {
              id: `optimistic-${crypto.randomUUID()}`,
              symbol: String(formData.get('symbol')),
              condition: String(formData.get('condition')) as 'ABOVE' | 'BELOW',
              threshold: Number(formData.get('threshold')),
              active: true,
              previousPrice: null,
              lastEvaluatedAt: null,
              createdAt: new Date(),
            },
          })
        }
      >
        <h2>Novo alerta</h2>
        <input name="intent" type="hidden" value="create" />
        <label>
          Símbolo
          <select name="symbol">
            {publicMarketQuotesFixture
              .filter((quote) => quote.kind === 'crypto')
              .map((quote) => (
                <option key={quote.symbol} value={quote.symbol}>
                  {quote.symbol} · {quote.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Condição
          <select name="condition">
            <option value="ABOVE">Acima de</option>
            <option value="BELOW">Abaixo de</option>
          </select>
        </label>
        <label>
          Limite USD
          <input min="0" name="threshold" required step="any" type="number" />
        </label>
        <button disabled={pending} type="submit">
          Criar alerta
        </button>
      </form>
      <div className="alert-toolbar">
        <label>
          <input
            checked={activeOnly}
            onChange={(event) => setActiveOnly(event.target.checked)}
            type="checkbox"
          />{' '}
          Somente ativos
        </label>
        <button onClick={() => void enableNotifications()} type="button">
          Ativar notificações
        </button>
        <form action={action}>
          <input name="intent" type="hidden" value="tick" />
          <button disabled={pending || state.alerts.length === 0} type="submit">
            {pending ? 'Executando…' : 'Executar tick mock'}
          </button>
        </form>
        <form action={action}>
          <input name="intent" type="hidden" value="dispatch" />
          <button
            disabled={pending || !state.outbox.some((item) => item.status === 'PENDING')}
            type="submit"
          >
            Despachar outbox
          </button>
        </form>
      </div>
      <p role="status">{notificationStatus}</p>
      {state.error ? (
        <p className="error" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.success ? <p role="status">{state.success}</p> : null}
      <div className="alert-list">
        {visible.map((alert) => (
          <AlertCard alert={alert} key={alert.id} onSubmit={submit} pending={pending} />
        ))}
      </div>
      <section>
        <h2>Eventos disparados</h2>
        <ul>
          {state.events.map((event) => (
            <li key={event.id}>
              {event.triggeredAt.toLocaleString('pt-BR')} ·{' '}
              {event.price.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
            </li>
          ))}
        </ul>
        {state.events.length === 0 ? <p>Nenhum cruzamento registrado.</p> : null}
      </section>
      <section>
        <h2>Caixa de saída transacional</h2>
        <div className="outbox-grid">
          {state.outbox.map((item) => (
            <article className="portfolio-card" key={item.id}>
              <strong>{item.channel}</strong>
              <p>
                {item.status} · tentativas: {item.attempts}
              </p>
              <small>{item.createdAt.toLocaleString('pt-BR')}</small>
            </article>
          ))}
        </div>
        {state.outbox.length === 0 ? <p>O tick mock criará itens PUSH e EMAIL aqui.</p> : null}
      </section>
    </section>
  );
}

function AlertCard({
  alert,
  onSubmit,
  pending,
}: {
  readonly alert: AlertView;
  readonly onSubmit: (formData: FormData, operation: AlertOptimisticOperation) => void;
  readonly pending: boolean;
}) {
  return (
    <article className="portfolio-card">
      <form
        action={(formData) =>
          onSubmit(formData, {
            type: 'update',
            alert: {
              ...alert,
              symbol: String(formData.get('symbol')),
              condition: String(formData.get('condition')) as 'ABOVE' | 'BELOW',
              threshold: Number(formData.get('threshold')),
              active: formData.get('active') === 'true',
              previousPrice: null,
              lastEvaluatedAt: null,
            },
          })
        }
      >
        <input name="intent" type="hidden" value="update" />
        <input name="alertId" type="hidden" value={alert.id} />
        <h2>Editar alerta</h2>
        <label>
          Símbolo
          <select defaultValue={alert.symbol} name="symbol">
            {publicMarketQuotesFixture
              .filter((quote) => quote.kind === 'crypto')
              .map((quote) => (
                <option key={quote.symbol} value={quote.symbol}>
                  {quote.symbol} · {quote.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Condição
          <select defaultValue={alert.condition} name="condition">
            <option value="ABOVE">Acima de</option>
            <option value="BELOW">Abaixo de</option>
          </select>
        </label>
        <label>
          Limite USD
          <input defaultValue={alert.threshold} min="0" name="threshold" step="any" type="number" />
        </label>
        <label>
          Status
          <select defaultValue={String(alert.active)} name="active">
            <option value="true">Ativo</option>
            <option value="false">Pausado</option>
          </select>
        </label>
        <p>
          {alert.previousPrice === null
            ? 'Aguardando primeiro tick'
            : `Último preço ${alert.previousPrice}`}
        </p>
        <button disabled={pending || alert.id.startsWith('optimistic-')} type="submit">
          Salvar edição
        </button>
      </form>
      <form action={(formData) => onSubmit(formData, { type: 'remove', id: alert.id })}>
        <input name="intent" type="hidden" value="remove" />
        <input name="alertId" type="hidden" value={alert.id} />
        <button disabled={pending || alert.id.startsWith('optimistic-')} type="submit">
          Remover
        </button>
      </form>
    </article>
  );
}
