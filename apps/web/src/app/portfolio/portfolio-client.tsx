/** @arquivo apps/web/src/app/portfolio/portfolio-client.tsx @resumo CRUD otimista de carteiras com rollback. @modulo M9 Carteira e alertas */
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { trpcClient } from '../../lib/trpc/client';

interface WalletSummary {
  readonly id: string;
  readonly name: string;
  readonly baseCurrency: string;
  readonly createdAt: Date;
}

const walletKey = ['portfolio', 'wallets'] as const;
const walletFormSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da carteira.').max(80),
  baseCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Use uma moeda ISO.'),
});
type WalletForm = z.infer<typeof walletFormSchema>;

export function PortfolioClient({
  initialWallets,
}: {
  readonly initialWallets: readonly WalletSummary[];
}) {
  const queryClient = useQueryClient();
  const wallets = useQuery({
    queryKey: walletKey,
    initialData: [...initialWallets],
    queryFn: async () => {
      const page = (await trpcClient.portfolio.wallets.query({ limit: 100 })) as {
        wallets: WalletSummary[];
      };
      return page.wallets;
    },
  });
  const form = useForm<WalletForm>({
    resolver: zodResolver(walletFormSchema),
    defaultValues: { name: '', baseCurrency: 'USD' },
  });
  const create = useMutation({
    mutationFn: (input: WalletForm) => trpcClient.portfolio.create.mutate(input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: walletKey });
      const previous = queryClient.getQueryData<WalletSummary[]>(walletKey) ?? [];
      queryClient.setQueryData<WalletSummary[]>(walletKey, [
        ...previous,
        { id: `optimistic-${crypto.randomUUID()}`, createdAt: new Date(), ...input },
      ]);
      return { previous };
    },
    onError: (_error, _input, context) => queryClient.setQueryData(walletKey, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKey }),
    onSuccess: () => form.reset({ name: '', baseCurrency: 'USD' }),
  });
  const update = useMutation({
    mutationFn: (input: { id: string; name: string; baseCurrency: string }) =>
      trpcClient.portfolio.update.mutate({
        walletId: input.id,
        update: { name: input.name, baseCurrency: input.baseCurrency },
      }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: walletKey });
      const previous = queryClient.getQueryData<WalletSummary[]>(walletKey) ?? [];
      queryClient.setQueryData<WalletSummary[]>(
        walletKey,
        previous.map((wallet) =>
          wallet.id === input.id
            ? { ...wallet, name: input.name, baseCurrency: input.baseCurrency }
            : wallet,
        ),
      );
      return { previous };
    },
    onError: (_error, _input, context) => queryClient.setQueryData(walletKey, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKey }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => trpcClient.portfolio.remove.mutate(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: walletKey });
      const previous = queryClient.getQueryData<WalletSummary[]>(walletKey) ?? [];
      queryClient.setQueryData<WalletSummary[]>(
        walletKey,
        previous.filter((wallet) => wallet.id !== id),
      );
      return { previous };
    },
    onError: (_error, _input, context) => queryClient.setQueryData(walletKey, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKey }),
  });
  return (
    <section className="portfolio-stack">
      <form onSubmit={form.handleSubmit((input) => create.mutate(input))}>
        <h2>Nova carteira</h2>
        <label>
          Nome
          <input {...form.register('name')} autoComplete="off" />
        </label>
        {form.formState.errors.name ? (
          <p className="error">{form.formState.errors.name.message}</p>
        ) : null}
        <label>
          Moeda base
          <input {...form.register('baseCurrency')} maxLength={3} />
        </label>
        <button disabled={create.isPending} type="submit">
          {create.isPending ? 'Criando…' : 'Criar carteira'}
        </button>
        {create.isError ? (
          <p className="error">Falha ao criar; a lista anterior foi restaurada.</p>
        ) : null}
      </form>
      <div className="wallet-grid">
        {wallets.data.map((wallet) => (
          <WalletCard
            key={wallet.id}
            onRemove={(id) => remove.mutate(id)}
            onUpdate={(input) => update.mutate(input)}
            pending={update.isPending || remove.isPending}
            wallet={wallet}
          />
        ))}
        {wallets.data.length === 0 ? (
          <p>Crie sua primeira carteira para acompanhar posições.</p>
        ) : null}
      </div>
    </section>
  );
}

function WalletCard({
  wallet,
  pending,
  onUpdate,
  onRemove,
}: {
  readonly wallet: WalletSummary;
  readonly pending: boolean;
  readonly onUpdate: (input: { id: string; name: string; baseCurrency: string }) => void;
  readonly onRemove: (id: string) => void;
}) {
  if (wallet.id.startsWith('optimistic-'))
    return (
      <article className="portfolio-card">
        <p className="eyebrow">{wallet.baseCurrency}</p>
        <h2>{wallet.name}</h2>
        <p>Salvando…</p>
      </article>
    );
  return (
    <article className="portfolio-card">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          onUpdate({
            id: wallet.id,
            name: String(data.get('name')),
            baseCurrency: String(data.get('baseCurrency')).toUpperCase(),
          });
        }}
      >
        <label>
          Nome
          <input defaultValue={wallet.name} name="name" required />
        </label>
        <label>
          Moeda
          <input defaultValue={wallet.baseCurrency} maxLength={3} name="baseCurrency" required />
        </label>
        <button disabled={pending} type="submit">
          Salvar edição
        </button>
      </form>
      <p>
        <Link href={`/portfolio/${wallet.id}`}>Abrir posições</Link>
      </p>
      <button disabled={pending} onClick={() => onRemove(wallet.id)} type="button">
        Remover carteira
      </button>
    </article>
  );
}
