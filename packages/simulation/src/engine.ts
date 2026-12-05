/**
 * @arquivo  packages/simulation/src/engine.ts
 * @resumo   Calcula uma carteira histórica determinística com caixa, taxas e rebalanceamento.
 * @porque   A matemática fica independente da UI e do Worker para ser auditável e testável.
 * @antes    Simuladores em componentes React misturavam estado visual, datas locais e cálculo.
 * @agora    Uma função pura recebe séries fechadas em UTC e devolve pontos/eventos serializáveis.
 * @modulo   M9 Máquina do Tempo
 */
import type {
  DatedValue,
  PortfolioPoint,
  SimulationEvent,
  SimulationInput,
  SimulationResult,
} from './types.js';

const DAY_MS = 86_400_000;
const EPSILON = 1e-8;

function parseCivilDateParts(date: string): readonly [year: number, month: number, day: number] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Data inválida: ${date}`);
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (daysInMonth === undefined || day < 1 || day > daysInMonth) {
    throw new Error(`Data inválida: ${date}`);
  }
  return [year, month, day];
}

function parseCivilDate(date: string): number {
  const [year, month, day] = parseCivilDateParts(date);
  return Date.UTC(year, month - 1, day);
}

function datesBetween(startDate: string, endDate: string): readonly string[] {
  const start = parseCivilDate(startDate);
  const end = parseCivilDate(endDate);
  if (end < start) throw new Error('A data final deve ser igual ou posterior à inicial.');
  return Array.from({ length: Math.floor((end - start) / DAY_MS) + 1 }, (_, index) =>
    new Date(start + index * DAY_MS).toISOString().slice(0, 10),
  );
}

interface NormalizedPoint {
  readonly date: string;
  readonly value: number;
}

interface AssetState {
  readonly symbol: string;
  readonly weightRatio: number;
  readonly prices: readonly (number | null)[];
  quantity: number;
  deferredCashUsd: number;
}

function normalizeSeries(series: readonly DatedValue[], label: string): readonly NormalizedPoint[] {
  const dates = new Set<string>();
  const values: NormalizedPoint[] = [];
  let sorted = true;
  let previousDate = '';
  for (const point of series) {
    parseCivilDateParts(point.date);
    if (!Number.isFinite(point.value) || point.value <= 0)
      throw new Error(`${label} contém valor inválido.`);
    if (dates.has(point.date)) throw new Error(`${label} contém data duplicada: ${point.date}`);
    dates.add(point.date);
    values.push(point);
    if (previousDate > point.date) sorted = false;
    previousDate = point.date;
  }
  return sorted ? values : values.sort((left, right) => (left.date < right.date ? -1 : 1));
}

function forwardFill(
  dates: readonly string[],
  series: readonly NormalizedPoint[],
): readonly (number | null)[] {
  let current: number | null = null;
  let seriesIndex = 0;
  return dates.map((date) => {
    let point = series[seriesIndex];
    while (point && point.date <= date) {
      current = point.value;
      seriesIndex += 1;
      point = series[seriesIndex];
    }
    return current;
  });
}

function round(value: number): number {
  return Number(value.toFixed(8));
}

function shouldRebalance(
  policy: SimulationInput['rebalancePolicy'],
  previous: string,
  current: string,
): boolean {
  if (policy === 'never') return false;
  const previousMonth = Number(previous.slice(5, 7));
  const currentMonth = Number(current.slice(5, 7));
  if (previous.slice(0, 4) === current.slice(0, 4) && previousMonth === currentMonth) return false;
  return policy === 'monthly' || [1, 4, 7, 10].includes(currentMonth);
}

export function simulatePortfolio(input: SimulationInput): SimulationResult {
  if (!Number.isFinite(input.initialValueBrl) || input.initialValueBrl <= 0) {
    throw new Error('O valor inicial deve ser positivo.');
  }
  const feeRate = (input.feePercent ?? 0) / 100;
  if (!Number.isFinite(feeRate) || feeRate < 0 || feeRate >= 1)
    throw new Error('A taxa deve estar entre 0% e 100%.');
  if (input.allocations.length === 0) throw new Error('Informe ao menos uma alocação.');
  const symbols = new Set<string>();
  let totalWeight = 0;
  for (const allocation of input.allocations) {
    if (allocation.symbol !== allocation.symbol.trim().toUpperCase())
      throw new Error('Símbolos devem estar normalizados em maiúsculas.');
    if (!allocation.symbol || symbols.has(allocation.symbol))
      throw new Error('Símbolos devem ser únicos e não vazios.');
    if (!Number.isFinite(allocation.weightPercent) || allocation.weightPercent <= 0)
      throw new Error('Pesos devem ser positivos.');
    symbols.add(allocation.symbol);
    totalWeight += allocation.weightPercent;
  }
  if (Math.abs(totalWeight - 100) > EPSILON) throw new Error('Os pesos devem somar 100%.');

  const dates = datesBetween(input.startDate, input.endDate);
  const exchangeRates = forwardFill(dates, normalizeSeries(input.usdToBrl, 'USD/BRL'));
  const initialExchangeRate = exchangeRates[0];
  if (initialExchangeRate === null || initialExchangeRate === undefined)
    throw new Error('USD/BRL não possui valor na data inicial.');
  const assets: AssetState[] = input.allocations.map((allocation) => {
    const source = input.pricesUsdBySymbol[allocation.symbol];
    if (!source) throw new Error(`Série ausente para ${allocation.symbol}.`);
    return {
      symbol: allocation.symbol,
      weightRatio: allocation.weightPercent / 100,
      prices: forwardFill(dates, normalizeSeries(source, allocation.symbol)),
      quantity: 0,
      deferredCashUsd: 0,
    };
  });

  const initialUsd = input.initialValueBrl / initialExchangeRate;
  const events: SimulationEvent[] = [
    { type: 'INITIAL_ALLOCATION', date: input.startDate, cashUsd: round(initialUsd) },
  ];
  let totalFeesUsd = 0;

  for (const asset of assets) {
    const amountUsd = initialUsd * asset.weightRatio;
    const price = asset.prices[0] ?? null;
    if (price === null) {
      asset.deferredCashUsd = amountUsd;
      events.push({
        type: 'DEFERRED_ALLOCATION',
        date: input.startDate,
        symbol: asset.symbol,
        cashUsd: round(amountUsd),
      });
    } else {
      const fee = amountUsd * feeRate;
      asset.quantity = (amountUsd - fee) / price;
      totalFeesUsd += fee;
    }
  }

  const series: PortfolioPoint[] = [];
  let peakUsd = 0;
  let maximumDrawdownPercent = 0;
  for (const [dayIndex, date] of dates.entries()) {
    for (const asset of assets) {
      const price = asset.prices[dayIndex] ?? null;
      if (asset.deferredCashUsd > 0 && price !== null) {
        const investedUsd = asset.deferredCashUsd;
        const fee = investedUsd * feeRate;
        asset.quantity = (investedUsd - fee) / price;
        asset.deferredCashUsd = 0;
        totalFeesUsd += fee;
        events.push({
          type: 'DEFERRED_INVESTED',
          date,
          symbol: asset.symbol,
          amountUsd: round(investedUsd),
        });
      }
    }

    if (dayIndex > 0 && shouldRebalance(input.rebalancePolicy, dates[dayIndex - 1] ?? date, date)) {
      let portfolioUsd = 0;
      for (const asset of assets) {
        const price = asset.prices[dayIndex] ?? null;
        portfolioUsd += asset.deferredCashUsd + asset.quantity * (price ?? 0);
      }
      let turnoverUsd = 0;
      for (const asset of assets) {
        const price = asset.prices[dayIndex] ?? null;
        if (price === null) continue;
        const currentUsd = asset.quantity * price;
        const targetUsd = portfolioUsd * asset.weightRatio;
        turnoverUsd += Math.abs(targetUsd - currentUsd);
      }
      const feeUsd = turnoverUsd * feeRate;
      const investableUsd = Math.max(0, portfolioUsd - feeUsd);
      totalFeesUsd += feeUsd;
      for (const asset of assets) {
        const price = asset.prices[dayIndex] ?? null;
        const targetUsd = investableUsd * asset.weightRatio;
        if (price === null) {
          asset.deferredCashUsd = targetUsd;
          asset.quantity = 0;
        } else if (price !== null) {
          asset.deferredCashUsd = 0;
          asset.quantity = targetUsd / price;
        }
      }
      events.push({
        type: 'REBALANCED',
        date,
        turnoverUsd: round(turnoverUsd),
        feeUsd: round(feeUsd),
      });
    }

    let valueUsd = 0;
    for (const asset of assets) {
      const price = asset.prices[dayIndex] ?? null;
      valueUsd += asset.deferredCashUsd + asset.quantity * (price ?? 0);
    }
    peakUsd = Math.max(peakUsd, valueUsd);
    const drawdownPercent = ((valueUsd - peakUsd) / peakUsd) * 100;
    maximumDrawdownPercent = Math.min(maximumDrawdownPercent, drawdownPercent);
    const exchangeRate = exchangeRates[dayIndex] ?? initialExchangeRate;
    series.push({
      date,
      valueUsd: round(valueUsd),
      valueBrl: round(valueUsd * exchangeRate),
      baselineUsd: round(initialUsd),
      baselineBrl: round(initialUsd * exchangeRate),
      cumulativeReturnPercent: round((valueUsd / initialUsd - 1) * 100),
      drawdownPercent: round(drawdownPercent),
    });
  }

  const final = series[series.length - 1] as PortfolioPoint;
  return {
    series,
    cumulativeReturnPercent: final.cumulativeReturnPercent,
    maximumDrawdownPercent: round(maximumDrawdownPercent),
    baselineReturnPercent: round((final.baselineBrl / input.initialValueBrl - 1) * 100),
    totalFeesUsd: round(totalFeesUsd),
    events,
  };
}
