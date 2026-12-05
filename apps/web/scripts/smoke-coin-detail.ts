/**
 * @arquivo  apps/web/scripts/smoke-coin-detail.ts
 * @resumo   Valida em Chrome real a página direta e o modal interceptado do detalhe de moeda.
 * @porque   Testes unitários não provam a interação entre cookies, App Router, parallel routes e histórico.
 * @modulo   M7 Mercado e visualização
 */
import { chromium } from '@playwright/test';

const baseUrl = process.env.COIN_SMOKE_URL ?? 'http://localhost:3000';
const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;
if (!email || !password) throw new Error('COIN_SMOKE_CREDENTIALS_REQUIRED');
const executablePath =
  process.env.CHROME_EXECUTABLE_PATH ??
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await chromium.launch({ executablePath, headless: true });
try {
  const directContext = await browser.newContext();
  const directPage = await directContext.newPage();
  const directResponse = await directPage.goto(`${baseUrl}/coins/btc`, {
    waitUntil: 'networkidle',
  });
  if (!directResponse?.ok())
    throw new Error(`COIN_DIRECT_HTTP_${directResponse?.status() ?? 'NO_RESPONSE'}`);
  await directPage.getByRole('heading', { name: /Bitcoin BTC/ }).waitFor();
  await directPage.getByText('Tabela acessível dos 180 candles').waitFor();
  if (await directPage.getByRole('dialog').isVisible())
    throw new Error('COIN_DIRECT_RENDERED_AS_MODAL');
  const cacheHeader = directResponse.headers()['x-nextjs-cache'] ?? 'not-exposed';
  await directContext.close();

  const modalContext = await browser.newContext();
  const signIn = await modalContext.request.post(`${baseUrl}/api/auth/sign-in/email`, {
    data: { email, password, callbackURL: '/dashboard' },
  });
  if (!signIn.ok()) throw new Error(`COIN_SMOKE_SIGN_IN_HTTP_${signIn.status()}`);
  const modalPage = await modalContext.newPage();
  await modalPage.goto(`${baseUrl}/dashboard`, { waitUntil: 'networkidle' });
  await modalPage.getByRole('link', { name: 'BTC', exact: true }).click();
  await modalPage.getByRole('dialog', { name: 'Detalhe da moeda' }).waitFor();
  if (!modalPage.url().endsWith('/coins/btc'))
    throw new Error(`COIN_MODAL_URL_MISMATCH:${modalPage.url()}`);
  await modalPage.keyboard.press('Escape');
  await modalPage.waitForURL(`${baseUrl}/dashboard`);
  if (await modalPage.getByRole('dialog').isVisible()) throw new Error('COIN_MODAL_DID_NOT_CLOSE');
  await modalContext.close();

  console.log(
    JSON.stringify(
      {
        direct: { url: `${baseUrl}/coins/btc`, status: directResponse.status(), cacheHeader },
        modal: { openedAt: `${baseUrl}/coins/btc`, closedAt: `${baseUrl}/dashboard` },
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
