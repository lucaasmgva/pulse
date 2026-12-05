/**
 * @arquivo  apps/web/src/app/coins/coin-chart.tsx
 * @resumo   Renderiza candles, volume e indicadores em Lightweight Charts com alternativa tabular.
 * @porque   Canvas oferece interação financeira fluida, enquanto a tabela preserva acesso por teclado e leitor de tela.
 * @antes    Wrappers antigos usavam addCandlestickSeries e escondiam o ciclo de vida do chart.
 * @agora    A API v5 usa addSeries(definition), panes e cleanup explícito. (verificado em 4/12/2026 contra v5.3.0)
 * @modulo   M7 Mercado e visualização
 */
'use client';

import type { DailyCandleFixture } from '@pulse/fixtures';
import { useAtom } from 'jotai';
import { Provider } from 'jotai/react';
import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  type MouseEventParams,
  type Time,
} from 'lightweight-charts';
import { useEffect, useMemo, useRef } from 'react';
import {
  calculateBollingerBands,
  calculateRsi,
  calculateSimpleMovingAverage,
} from '../../lib/market/indicators';
import { bollingerEnabledAtom, movingAverageEnabledAtom, rsiEnabledAtom } from './indicator-atoms';
import { IndicatorHelp } from './indicator-help';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 4,
});
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function timeKey(time: Time | undefined): string | null {
  if (typeof time === 'string') return time;
  if (typeof time === 'number') return new Date(time * 1_000).toISOString().slice(0, 10);
  if (time) {
    return `${time.year}-${String(time.month).padStart(2, '0')}-${String(time.day).padStart(2, '0')}`;
  }
  return null;
}

function ChartCanvas({
  candles,
  symbol,
}: {
  readonly candles: readonly DailyCandleFixture[];
  readonly symbol: string;
}) {
  const [showMovingAverage] = useAtom(movingAverageEnabledAtom);
  const [showBollinger] = useAtom(bollingerEnabledAtom);
  const [showRsi] = useAtom(rsiEnabledAtom);
  const container = useRef<HTMLDivElement>(null);
  const crosshair = useRef<HTMLParagraphElement>(null);
  const movingAverage = useMemo(() => calculateSimpleMovingAverage(candles), [candles]);
  const bollinger = useMemo(() => calculateBollingerBands(candles), [candles]);
  const rsi = useMemo(() => calculateRsi(candles), [candles]);

  useEffect(() => {
    if (!container.current) return;
    const chart = createChart(container.current, {
      autoSize: true,
      height: 540,
      layout: {
        // A atribuição visível logo abaixo satisfaz a licença sem inserir um link focável dentro do canvas aria-hidden.
        attributionLogo: false,
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#b8bdca',
        panes: { separatorColor: '#3e4658', separatorHoverColor: '#5f6b83' },
      },
      grid: {
        vertLines: { color: 'rgba(128, 139, 161, 0.12)' },
        horzLines: { color: 'rgba(128, 139, 161, 0.12)' },
      },
      timeScale: { borderColor: '#3e4658', timeVisible: false },
      rightPriceScale: { borderColor: '#3e4658' },
    });
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#37d996',
      downColor: '#f26d78',
      wickUpColor: '#37d996',
      wickDownColor: '#f26d78',
      borderVisible: false,
    });
    candleSeries.setData(
      candles.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })),
    );
    const volumeSeries = chart.addSeries(
      HistogramSeries,
      { priceFormat: { type: 'volume' }, priceScaleId: 'volume', lastValueVisible: false },
      1,
    );
    volumeSeries.setData(
      candles.map((candle) => ({
        time: candle.time,
        value: candle.volume,
        color:
          candle.close >= candle.open ? 'rgba(55, 217, 150, 0.55)' : 'rgba(242, 109, 120, 0.55)',
      })),
    );
    if (showMovingAverage) {
      chart
        .addSeries(LineSeries, { color: '#f7c65f', lineWidth: 2, priceLineVisible: false })
        .setData([...movingAverage]);
    }
    if (showBollinger) {
      chart
        .addSeries(LineSeries, { color: '#8ca8ff', lineWidth: 1, priceLineVisible: false })
        .setData(bollinger.map((point) => ({ time: point.time, value: point.upper })));
      chart
        .addSeries(LineSeries, { color: '#8ca8ff', lineWidth: 1, priceLineVisible: false })
        .setData(bollinger.map((point) => ({ time: point.time, value: point.lower })));
    }
    if (showRsi) {
      chart
        .addSeries(
          LineSeries,
          {
            color: '#d78cff',
            lineWidth: 2,
            priceLineVisible: false,
            priceFormat: { type: 'custom', formatter: (value: number) => value.toFixed(0) },
          },
          2,
        )
        .setData([...rsi]);
    }
    chart.panes()[1]?.setHeight(115);
    chart.panes()[2]?.setHeight(125);
    chart.timeScale().fitContent();
    const handleCrosshair = (parameter: MouseEventParams) => {
      if (!crosshair.current) return;
      const key = timeKey(parameter.time);
      const candle = key ? candles.find((item) => item.time === key) : undefined;
      crosshair.current.textContent = candle
        ? `${date.format(new Date(`${candle.time}T00:00:00.000Z`))}: abertura ${money.format(candle.open)}, máxima ${money.format(candle.high)}, mínima ${money.format(candle.low)}, fechamento ${money.format(candle.close)}.`
        : `Passe o cursor sobre o gráfico de ${symbol} para inspecionar um candle.`;
    };
    chart.subscribeCrosshairMove(handleCrosshair);
    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshair);
      chart.remove();
    };
  }, [bollinger, candles, movingAverage, rsi, showBollinger, showMovingAverage, showRsi, symbol]);

  return (
    <div className="coin-chart-frame">
      <div aria-hidden="true" className="coin-chart-canvas" ref={container} />
      <p aria-live="polite" className="coin-chart-crosshair" ref={crosshair}>
        Passe o cursor sobre o gráfico de {symbol} para inspecionar um candle.
      </p>
    </div>
  );
}

function IndicatorControls() {
  const [movingAverage, setMovingAverage] = useAtom(movingAverageEnabledAtom);
  const [bollinger, setBollinger] = useAtom(bollingerEnabledAtom);
  const [rsi, setRsi] = useAtom(rsiEnabledAtom);
  return (
    <fieldset className="indicator-controls">
      <legend>Indicadores</legend>
      <label>
        <input
          checked={movingAverage}
          onChange={(event) => setMovingAverage(event.target.checked)}
          type="checkbox"
        />
        Média móvel (20)
        <IndicatorHelp id="ma" label="Média móvel">
          Suaviza os fechamentos dos últimos 20 dias; não prevê o próximo preço.
        </IndicatorHelp>
      </label>
      <label>
        <input
          checked={bollinger}
          onChange={(event) => setBollinger(event.target.checked)}
          type="checkbox"
        />
        Bandas de Bollinger
        <IndicatorHelp id="bollinger" label="Bandas de Bollinger">
          Envelopes de dois desvios-padrão ao redor da média de 20 dias, usados para observar
          dispersão.
        </IndicatorHelp>
      </label>
      <label>
        <input checked={rsi} onChange={(event) => setRsi(event.target.checked)} type="checkbox" />
        RSI (14)
        <IndicatorHelp id="rsi" label="RSI">
          Oscilador de força relativa entre 0 e 100; leituras extremas não são sinais de compra ou
          venda.
        </IndicatorHelp>
      </label>
    </fieldset>
  );
}

export function CoinChartExplorer({
  candles,
  symbol,
}: {
  readonly candles: readonly DailyCandleFixture[];
  readonly symbol: string;
}) {
  return (
    <Provider>
      <section aria-labelledby="chart-title" className="coin-chart-section">
        <div className="coin-section-heading">
          <div>
            <p className="eyebrow">180 dias · fechamento UTC</p>
            <h2 id="chart-title">Preço, volume e indicadores</h2>
          </div>
          <IndicatorControls />
        </div>
        <ChartCanvas candles={candles} symbol={symbol} />
        <p className="chart-attribution">
          Gráfico por{' '}
          <a href="https://www.tradingview.com/" rel="noreferrer" target="_blank">
            TradingView Lightweight Charts
          </a>
          . Dados sintéticos e atrasados.
        </p>
        <details className="coin-data-table">
          <summary>Tabela acessível dos 180 candles</summary>
          <div className="coin-data-table-scroll">
            <table>
              <caption>Série diária sintética de {symbol}, com datas fechadas em UTC.</caption>
              <thead>
                <tr>
                  <th className="coin-data-heading">Data</th>
                  <th className="coin-data-heading">Abertura</th>
                  <th className="coin-data-heading">Máxima</th>
                  <th className="coin-data-heading">Mínima</th>
                  <th className="coin-data-heading">Fechamento</th>
                  <th className="coin-data-heading">Volume</th>
                </tr>
              </thead>
              <tbody>
                {candles.map((candle) => (
                  <tr key={candle.time}>
                    <th className="coin-data-date" scope="row">
                      {date.format(new Date(`${candle.time}T00:00:00.000Z`))}
                    </th>
                    <td className="coin-data-value">{money.format(candle.open)}</td>
                    <td className="coin-data-value">{money.format(candle.high)}</td>
                    <td className="coin-data-value">{money.format(candle.low)}</td>
                    <td className="coin-data-value">{money.format(candle.close)}</td>
                    <td className="coin-data-value">{compact.format(candle.volume)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </Provider>
  );
}
