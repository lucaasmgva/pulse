# Pulse

Track crypto markets, save pairs and catch price crossings in your browser, using Binance Spot data or a repeatable simulation.

[Open Pulse](https://pulse-lyart-ten.vercel.app/) · [Charts & market views](#charts--market-views) · [Demo gallery](docs/architecture.md#demo-gallery) · [Run locally](#run-locally) · [![Pulse checks on main](https://github.com/lucaasmgva/pulse/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/lucaasmgva/pulse/actions/workflows/ci.yml)

- Search the [screener](docs/architecture.md#screener), star a pair and open its [1m or 5m chart](docs/architecture.md#market-detail).
- Check the age of each quote, even when the connection looks healthy.
- Set a browser-local alert or switch to Burst to explore 300 simulated markets.

## Charts & market views

Local [18.7 Demo build](docs/testing.md#187-candidate-audit) · Calm · seed 42 · DEMO14 / USDT. Simulated data, not investment advice.
Select any screenshot to open it at full size. Desktop (1440 × 900) is on the left and mobile (390 × 844) on the right.

### Market overview

Each sparkline traces recent observations from this session. Select a card to open the pair, or inspect its sparkline without leaving the overview.

**Dark mode**

<p>
  <a href="docs/images/overview-desktop-dark.webp"><img width="76%" src="docs/images/overview-desktop-dark.webp" alt="Dark desktop overview with sparklines for six simulated markets"></a>
  <a href="docs/images/overview-mobile-dark.webp"><img width="22%" src="docs/images/overview-mobile-dark.webp" alt="Dark mobile overview with the featured DEMO14 sparkline above the bottom navigation"></a>
</p>

**Light mode**

<p>
  <a href="docs/images/overview-desktop-light.webp"><img width="76%" src="docs/images/overview-desktop-light.webp" alt="Light desktop overview with sparklines for six simulated markets"></a>
  <a href="docs/images/overview-mobile-light.webp"><img width="22%" src="docs/images/overview-mobile-light.webp" alt="Light mobile overview with the featured DEMO14 sparkline above the bottom navigation"></a>
</p>

### Line

Follow closing prices across 120 one-minute intervals. The horizontal axis shows time in UTC.

**Dark mode**

<p>
  <a href="docs/images/line-desktop-dark.webp"><img width="76%" src="docs/images/line-desktop-dark.webp" alt="Dark desktop line chart of DEMO14 closes in USDT beside the order book"></a>
  <a href="docs/images/line-mobile-dark.webp"><img width="22%" src="docs/images/line-mobile-dark.webp" alt="Dark mobile Chart tab showing 120 one-minute closes and a text summary"></a>
</p>

**Light mode**

<p>
  <a href="docs/images/line-desktop-light.webp"><img width="76%" src="docs/images/line-desktop-light.webp" alt="Light desktop line chart of DEMO14 closes in USDT beside the order book"></a>
  <a href="docs/images/line-mobile-light.webp"><img width="22%" src="docs/images/line-mobile-light.webp" alt="Light mobile Chart tab showing 120 one-minute closes and a text summary"></a>
</p>

### Candles

Inspect a candle to see its open, high, low and close. Both views show the last 24 one-minute candles.

**Dark mode**

<p>
  <a href="docs/images/candles-desktop-dark.webp"><img width="76%" src="docs/images/candles-desktop-dark.webp" alt="Dark desktop candlestick chart with a selected candle and its four prices"></a>
  <a href="docs/images/candles-mobile-dark.webp"><img width="22%" src="docs/images/candles-mobile-dark.webp" alt="Dark mobile chart with 24 candles and a price tooltip"></a>
</p>

**Light mode**

<p>
  <a href="docs/images/candles-desktop-light.webp"><img width="76%" src="docs/images/candles-desktop-light.webp" alt="Light desktop candlestick chart with a selected candle and its four prices"></a>
  <a href="docs/images/candles-mobile-light.webp"><img width="22%" src="docs/images/candles-mobile-light.webp" alt="Light mobile chart with 24 candles and a price tooltip"></a>
</p>

### Order Book

Compare the ten best asks and bids on either side of the spread. The book sits beside the chart on wide screens and has its own tab on mobile.

**Dark mode**

<p>
  <a href="docs/images/book-desktop-dark.webp"><img width="76%" src="docs/images/book-desktop-dark.webp" alt="Dark desktop order book with asks, spread and bids beside five-minute candles"></a>
  <a href="docs/images/book-mobile-dark.webp"><img width="22%" src="docs/images/book-mobile-dark.webp" alt="Dark mobile Order Book tab with simulated asks above the spread and bids below"></a>
</p>

**Light mode**

<p>
  <a href="docs/images/book-desktop-light.webp"><img width="76%" src="docs/images/book-desktop-light.webp" alt="Light desktop order book with asks, spread and bids beside five-minute candles"></a>
  <a href="docs/images/book-mobile-light.webp"><img width="22%" src="docs/images/book-mobile-light.webp" alt="Light mobile Order Book tab with simulated asks above the spread and bids below"></a>
</p>

## Why the last price is not enough

One message contains **99 → 101 → 99**. A card can finish at 99 without showing 101. An alert at 100 must still fire once. Pulse evaluates every accepted miniTicker before publishing prices once per message.

Try it in Calm with seed 42 and no DEMO1 rules: **Prepare 99 → Create alert → Run crossing**. [See the trigger at 101](docs/architecture.md#crossing-alert).

```mermaid
flowchart TD
    S[Server snapshot] -->|SSR| V[Overview and screener]
    P[Demo or live prices] --> A[Check alerts per item]
    A --> M[Publish prices per message]
    M --> V
    C[Candle history and stream] --> D[Detail chart]
    B[Browser preferences] --> R[Saved rules]
    R -.-> A
    B --> W[Watchlist]
    W --> V
```

[Next.js and TypeScript architecture](docs/architecture.md) · [Replay equivalence](docs/development-log.md#141-correctness-before-performance)

## What the benchmarks changed

| Experiment                                             | Sample                 | Result and limit                                                                                                        |
| ------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| [E1 · Publication](docs/bench-14-2.md#engine)          | 5 trials per condition | Proxy engine median: 56.2 ms per run for message vs 65.7 ms for frame. Keep message.                                    |
| [E2 · Subscriptions](docs/bench-14-2.md#subscriptions) | 5 per condition        | Narrow subscriptions cut median proxy renders from 180 to 58, without a consistent interaction win.                     |
| [E3 · Screener](docs/bench-14-2.md#screen)             | 5 per condition        | Virtualization cut Burst DOM descendants from 3,315 to 150. Calm interactions did not improve in the original workload. |
| [E4 · Chart entry](docs/bench-14-3.md#automatic-chart) | 40 navigations         | 32 exceeded 200 ms from link activation to observed frame. This includes navigation, not just chart rendering.          |

These are lab results for the linked builds, not field metrics or measurements of the current deployment.

## Run locally

Use Node 26.14.0 and pnpm 12.26.0. No API keys required. In PowerShell:

```powershell
$env:NEXT_TELEMETRY_DISABLED='1'
$env:PULSE_MODE='demo'
pnpm install --frozen-lockfile
pnpm build
pnpm start -H 127.0.0.1
```

Open http://127.0.0.1:3000. Stop the server before running checks. See [tests and browser setup](docs/testing.md) and [demo vs live configuration](docs/architecture.md#source-selection).

## Decisions

**Mobile layout.** In [CI #61](https://github.com/lucaasmgva/pulse/actions/runs/52516159641), Firefox never reached the position check because the first chart was not ready. Advance the Demo clock instead of increasing the timeout. This checks layout with populated cards, not how fast the chart appears. Revisit if sampling changes. [Test notes](docs/decisions.md#mobile-hydration-and-demo-time).

**In one sentence:** Compare the second card before and after the charts fill in, without racing the next price update.

**Chart inspection.** [CI #60](https://github.com/lucaasmgva/pulse/actions/runs/52511440024) reported the last sample instead of the first in WebKit. After touch navigation, verify mouse inspection on the card before moving to its left edge. This adds a hover rather than relaxing the expected value or timeout. The failure did not recur locally; revisit with a pointer trace if it returns. [Test notes](docs/decisions.md#card-inspection-after-touch-navigation).

**In one sentence:** Check that the chart is responding to the mouse before checking which price it selects.

A green badge can describe older code. We record the local build, CI run and public deployment separately instead of treating one as proof of all three. Recheck them after publication. [Acceptance matrix](docs/release-readiness.md#187-acceptance-matrix) · [Decision history](docs/decisions.md#archived-readme-decisions).

**In one sentence:** A passing build tells you what was tested, not what visitors are running.

## Limits and deployment history

Alerts cover observed events while the page runs. Gaps can hide crossings, and two tabs can both announce one. [Guided demo](docs/release-readiness.md#guided-demo) · [Accessibility limits](docs/testing.md#186-stability-and-accessibility) · [Live data restrictions](docs/live-data.md) · [Dated deployment checks](docs/release-readiness.md#187-external-evidence).
