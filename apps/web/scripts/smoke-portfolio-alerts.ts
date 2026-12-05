/**
 * @arquivo  apps/web/scripts/smoke-portfolio-alerts.ts
 * @resumo   Valida o aceite F6 em Chrome real com sessão, banco, SW mock e Mailpit.
 * @porque   Testes de domínio não provam formulários, UI otimista e fluxo integrado do App Router.
 * @modulo   M9 Carteira e alertas
 */
import { chromium } from '@playwright/test';
import { createDatabaseConnection, users } from '@pulse/db';
import { eq } from 'drizzle-orm';

const baseUrl = process.env.F6_SMOKE_URL ?? 'http://localhost:3000';
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('F6_SMOKE_DATABASE_REQUIRED');
const executablePath =
  process.env.CHROME_EXECUTABLE_PATH ??
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const suffix = Date.now().toString(36);
const email = `f6-smoke-${suffix}@pulse.local`;
const password = 'F6Smoke!2026';
const walletName = `F6 Smoke ${suffix}`;
const editedWalletName = `F6 Editada ${suffix}`;

const browser = await chromium.launch({ executablePath, headless: true });
try {
  const context = await browser.newContext();
  const signUp = await context.request.post(`${baseUrl}/api/auth/sign-up/email`, {
    data: { name: 'F6 Smoke', email, password, callbackURL: '/portfolio' },
  });
  if (!signUp.ok()) throw new Error(`F6_SIGN_UP_HTTP_${signUp.status()}`);
  const page = await context.newPage();

  await page.goto(`${baseUrl}/portfolio`, { waitUntil: 'networkidle' });
  const createWallet = page
    .locator('form')
    .filter({ has: page.getByRole('heading', { name: 'Nova carteira' }) });
  await createWallet.getByLabel('Nome').fill(walletName);
  await createWallet.getByLabel('Moeda base').fill('USD');
  await createWallet.getByRole('button', { name: 'Criar carteira' }).click();
  const walletCard = page
    .locator('article')
    .filter({ has: page.locator('input[name="name"]') })
    .last();
  await walletCard.waitFor();
  if ((await walletCard.getByLabel('Nome').inputValue()) !== walletName)
    throw new Error('F6_WALLET_OPTIMISTIC_CREATE_MISMATCH');
  await walletCard.getByLabel('Nome').fill(editedWalletName);
  await walletCard.getByRole('button', { name: 'Salvar edição' }).click();
  if ((await walletCard.getByLabel('Nome').inputValue()) !== editedWalletName)
    throw new Error('F6_WALLET_EDIT_MISMATCH');
  await walletCard.getByRole('link', { name: 'Abrir posições' }).click();
  await page.getByRole('heading', { name: editedWalletName }).waitFor();

  const holdingForm = page.locator('form').filter({
    has: page.getByRole('heading', { name: 'Adicionar ou editar posição' }),
  });
  await holdingForm.getByLabel('Ativo').selectOption('BTC');
  await holdingForm.getByLabel('Quantidade').fill('1');
  await holdingForm.getByLabel('Custo médio USD').fill('50000');
  await holdingForm.getByRole('button', { name: 'Salvar posição' }).click();
  await page.locator('.position-row').filter({ hasText: 'BTC' }).waitFor();
  await holdingForm.getByLabel('Quantidade').fill('2');
  await holdingForm.getByLabel('Custo médio USD').fill('45000');
  await holdingForm.getByRole('button', { name: 'Salvar posição' }).click();
  const btcRow = page.locator('.position-row').filter({ hasText: 'BTC' });
  await btcRow.getByText('2', { exact: true }).waitFor();
  await btcRow.getByRole('button', { name: 'Remover' }).click();
  await btcRow.waitFor({ state: 'detached' });
  await page.getByRole('link', { name: 'Voltar' }).click();
  const editedCard = page
    .locator('article')
    .filter({ has: page.locator('input[name="name"]') })
    .last();
  await editedCard.getByRole('button', { name: 'Remover carteira' }).click();
  await editedCard.waitFor({ state: 'detached' });

  await page.goto(`${baseUrl}/alerts`, { waitUntil: 'networkidle' });
  const createAlert = page
    .locator('form')
    .filter({ has: page.getByRole('heading', { name: 'Novo alerta' }) });
  await createAlert.getByLabel('Símbolo').selectOption('BTC');
  await createAlert.getByLabel('Condição').selectOption('ABOVE');
  await createAlert.getByLabel('Limite USD').fill('100000');
  await createAlert.getByRole('button', { name: 'Criar alerta' }).click();
  const alertCard = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'Editar alerta' }) })
    .first();
  await alertCard.waitFor();
  await alertCard.getByLabel('Símbolo').selectOption('ETH');
  await alertCard.getByLabel('Condição').selectOption('BELOW');
  await alertCard.getByLabel('Limite USD').fill('3000');
  await alertCard.getByRole('button', { name: 'Salvar edição' }).click();
  await page.getByRole('button', { name: 'Executar tick mock' }).click();
  await page.getByText('1 alerta(s) disparado(s) pelo tick mock.').waitFor();
  await page
    .getByRole('heading', { name: 'Eventos disparados' })
    .locator('..')
    .getByRole('listitem')
    .first()
    .waitFor();
  await page.getByText('PENDING · tentativas: 0').first().waitFor();
  await page.getByRole('button', { name: 'Despachar outbox' }).click();
  await page.getByText('2 entrega(s) concluída(s); 0 falha(s).').waitFor();
  if ((await page.getByText('DELIVERED · tentativas: 1').count()) < 2)
    throw new Error('F6_OUTBOX_NOT_DELIVERED');
  await alertCard.getByRole('button', { name: 'Remover' }).click();
  await alertCard.waitFor({ state: 'detached' });

  console.log(
    JSON.stringify(
      {
        portfolio: { created: walletName, edited: editedWalletName, holding: 'BTC' },
        alerts: { editedTo: 'ETH BELOW 3000', triggered: 1, delivered: 2 },
      },
      null,
      2,
    ),
  );
  await context.close();
} finally {
  await browser.close();
  const { close, db } = createDatabaseConnection(databaseUrl);
  try {
    await db.delete(users).where(eq(users.email, email));
  } finally {
    await close();
  }
}
