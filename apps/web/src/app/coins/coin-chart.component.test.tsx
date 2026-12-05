// @vitest-environment jsdom
/**
 * @arquivo  apps/web/src/app/coins/coin-chart.component.test.tsx
 * @resumo   Exercita controles atômicos e alternativa tabular sem depender de canvas real.
 * @porque   O contrato acessível deve ser testável mesmo quando jsdom não implementa renderização gráfica.
 * @modulo   M7 Mercado e visualização
 */
import { createDailyCandlesFixture } from '@pulse/fixtures';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CoinChartExplorer } from './coin-chart';

const remove = vi.fn();
const setData = vi.fn();
vi.mock('lightweight-charts', () => ({
  CandlestickSeries: 'candlestick',
  ColorType: { Solid: 'solid' },
  HistogramSeries: 'histogram',
  LineSeries: 'line',
  createChart: () => ({
    addSeries: () => ({ setData }),
    panes: () => [{ setHeight: vi.fn() }, { setHeight: vi.fn() }, { setHeight: vi.fn() }],
    remove,
    subscribeCrosshairMove: vi.fn(),
    unsubscribeCrosshairMove: vi.fn(),
    timeScale: () => ({ fitContent: vi.fn() }),
  }),
}));

beforeEach(() => {
  remove.mockClear();
  setData.mockClear();
  HTMLElement.prototype.togglePopover = vi.fn();
});

describe('CoinChartExplorer', () => {
  it('renders accessible candle data and toggles an indicator atom', () => {
    const candles = createDailyCandlesFixture('BTC');
    render(<CoinChartExplorer candles={candles} symbol="BTC" />);
    expect(screen.getByText('Tabela acessível dos 180 candles')).toBeTruthy();
    expect(screen.getByText('Preço, volume e indicadores')).toBeTruthy();
    const movingAverage = screen.getByRole('checkbox', { name: /Média móvel/ });
    expect(movingAverage).toBeChecked();
    fireEvent.click(movingAverage);
    expect(movingAverage).not.toBeChecked();
    expect(setData).toHaveBeenCalled();
  });

  it('opens native indicator help through a keyboard-accessible button', () => {
    render(<CoinChartExplorer candles={createDailyCandlesFixture('ETH')} symbol="ETH" />);
    fireEvent.click(screen.getByRole('button', { name: 'O que é RSI?' }));
    expect(HTMLElement.prototype.togglePopover).toHaveBeenCalledOnce();
  });
});
