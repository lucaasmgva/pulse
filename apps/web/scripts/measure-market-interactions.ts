/**
 * @arquivo  apps/web/scripts/measure-market-interactions.ts
 * @resumo   Mede Event Timing e long tasks ao filtrar a lista virtualizada autenticada.
 * @porque   INP só é representativo em navegador real, sobre uma sessão e UI de produção/local reais.
 * @modulo   M3 Dados ao vivo
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const measurementUrl = process.env.MARKET_MEASURE_URL;
if (!measurementUrl) throw new Error('MARKET_MEASURE_URL_REQUIRED');
const email = process.env.MARKET_MEASURE_EMAIL ?? process.env.SEED_ADMIN_EMAIL;
const password = process.env.MARKET_MEASURE_PASSWORD ?? process.env.SEED_ADMIN_PASSWORD;
if (!email || !password) throw new Error('MARKET_MEASURE_CREDENTIALS_REQUIRED');
const executablePath =
  process.env.CHROME_EXECUTABLE_PATH ??
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const resultsDirectory = new URL('../measurements/results/', import.meta.url);
const browser = await chromium.launch({ executablePath, headless: true });
try {
  const page = await browser.newPage();
  await page.goto(measurementUrl, { waitUntil: 'networkidle' });
  let search = page.getByLabel('Buscar ativo');
  if (!(await search.isVisible())) {
    const response = await page.request.post(
      new URL('/api/auth/sign-in/email', measurementUrl).toString(),
      {
        data: { email, password, callbackURL: '/dashboard' },
      },
    );
    if (!response.ok()) throw new Error(`MARKET_MEASURE_SIGN_IN_FAILED:HTTP_${response.status()}`);
    await page.goto(measurementUrl, { waitUntil: 'networkidle' });
    search = page.getByLabel('Buscar ativo');
  }
  try {
    await search.waitFor({ state: 'visible', timeout: 15_000 });
  } catch {
    throw new Error('MARKET_MEASURE_AUTHENTICATED_DASHBOARD_REQUIRED');
  }
  await page.evaluate(() => {
    const entries: PerformanceEntry[] = [];
    for (const type of ['event', 'longtask'] as const) {
      try {
        const options: PerformanceObserverInit & { readonly durationThreshold?: number } =
          type === 'event'
            ? { type, buffered: true, durationThreshold: 0 }
            : { type, buffered: true };
        new PerformanceObserver((list) => entries.push(...list.getEntries())).observe(options);
      } catch {
        // Navegadores sem suporte não impedem a captura das métricas suportadas.
      }
    }
    Object.assign(window, { __pulsePerformanceEntries: entries });
  });
  await search.click();
  const updateStartedAt = await page.evaluate(() => performance.now());
  await page.keyboard.type('Ethereum');
  await page.getByText('1 ativos encontrados', { exact: true }).waitFor({ timeout: 5_000 });
  const filterUpdateMilliseconds = await page.evaluate(
    (startedAt) => performance.now() - startedAt,
    updateStartedAt,
  );
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  const metrics = await page.evaluate((filterUpdateMilliseconds) => {
    const entries =
      (window as Window & { __pulsePerformanceEntries?: PerformanceEntry[] })
        .__pulsePerformanceEntries ?? [];
    const interactions = entries
      .filter((entry) => entry.entryType === 'event' && entry.duration > 0)
      .map((entry) => ({ name: entry.name, duration: entry.duration, startTime: entry.startTime }));
    const inputInteractions = interactions.filter((entry) =>
      ['beforeinput', 'click', 'input', 'keydown', 'keyup'].includes(entry.name),
    );
    const longTasks = entries
      .filter((entry) => entry.entryType === 'longtask')
      .map((entry) => ({ duration: entry.duration, startTime: entry.startTime }));
    return {
      interactions,
      inputInteractions,
      longTasks,
      worstInteractionMilliseconds: Math.max(0, ...interactions.map((entry) => entry.duration)),
      worstInputInteractionMilliseconds: Math.max(
        0,
        ...inputInteractions.map((entry) => entry.duration),
      ),
      totalLongTaskMilliseconds: longTasks.reduce((total, entry) => total + entry.duration, 0),
      filterUpdateMilliseconds,
    };
  }, filterUpdateMilliseconds);
  const report = { generatedAt: new Date().toISOString(), url: measurementUrl, metrics };
  await mkdir(resultsDirectory, { recursive: true });
  const resultFile = new URL(`market-interactions-${Date.now()}.json`, resultsDirectory);
  await writeFile(resultFile, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  console.log(`Relatório salvo em ${fileURLToPath(resultFile)}`);
} finally {
  await browser.close();
}
