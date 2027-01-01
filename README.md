# Pulse

Pulse is a real-time crypto dashboard with interactive charts, an order book and browser-local price alerts.

[Open Pulse](https://pulse-lyart-ten.vercel.app/) · [Try the alert](#try-the-alert) · [Architecture](docs/architecture.md) · [Run locally](#run-locally)

**Live** uses Binance Spot data. **Demo** simulates markets without credentials. The order book is simulated in Demo and available in Live when depth is enabled. [Data sources and limits](docs/live-data.md)

**Stack:** Next.js App Router · React · TypeScript · Tailwind CSS · Playwright

## Try the alert

**What if a price crosses 100 and returns to 99 before the screen updates?**

If you're in Live, choose **Try demo**. Use **Calm**, **Seed 42** and a fresh browser profile with no DEMO1 alerts. Open **Price alerts**.

1. Select **Prepare 99**. This sets the reference price to 99 USDT and fills in DEMO1 / USDT, **At or above (≥)** and **100**.
2. Select **Create alert**, then **Run crossing**.
3. Look for **3/3 items accepted** and one **Triggered** alert at **101 USDT**. The screener shows **99 USDT** again.

The simulator sends **99 → 101 → 99** in one message. Pulse checks each accepted price in order before updating the screen. The rise to 101 crosses the threshold. The return to 99 is downward, and the rule stays triggered until you rearm it. [See the result](docs/architecture.md#crossing-alert)

Live alerts cover only updates Pulse receives and accepts while the session runs. The feed can omit intermediate prices, so a crossing can go undetected. Two tabs can both announce the same crossing.

## How it works

- **Alerts before rendering.** A card can show only the final price without losing the alert for an intermediate one. [Follow the data path](docs/architecture.md#from-a-price-update-to-the-screen)
- **One socket per live session.** The shared layout keeps the session alive as you move between the overview and a pair. The chart and order book change subscriptions without restarting the price feed. [Subscription design](docs/decisions.md#177-independent-subscriptions)
- **Why publish once per message?** In a lab replay, waiting for animation frames still produced 30 publications. Median engine processing time per run was 56.2 ms with message-based updates and 65.7 ms with frame-based updates. These are five runs per strategy, not live latency measurements. [Experiment and data](docs/bench-14-2.md#engine)

## Market overview

<a href="docs/images/overview-desktop-dark.webp"><img width="100%" src="docs/images/overview-desktop-dark.webp" alt="Dark desktop dashboard showing six simulated markets with a price tooltip on the DEMO18 sparkline"></a>

<p align="center">
  <a href="docs/images/candles-mobile-light.webp"><img width="45%" src="docs/images/candles-mobile-light.webp" alt="Light mobile view of 24 simulated DEMO14 candles with a selected candle and its prices"></a>
  &nbsp;
  <a href="docs/images/book-mobile-dark.webp"><img width="45%" src="docs/images/book-mobile-dark.webp" alt="Dark mobile view of the simulated DEMO14 order book with bid and ask depth and the spread"></a>
</p>

[Full Demo gallery: overview, charts and order book in both themes](docs/architecture.md#demo-gallery)

## Run locally

Use Node.js 26.14.0 and pnpm 12.26.0 from the repository root. No API keys are needed. Choose the setup for your shell.

**PowerShell** (tested on Windows)

```powershell
$env:PULSE_MODE='demo'
$env:NEXT_TELEMETRY_DISABLED='1'
```

**Bash** (syntax provided, not tested locally)

```bash
export PULSE_MODE=demo NEXT_TELEMETRY_DISABLED=1
```

In either shell:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start -H 127.0.0.1
```

Open http://127.0.0.1:3000. Stop the server before running tests. Playwright starts its own servers using the production build.

```sh
pnpm test
pnpm exec playwright install chromium
pnpm e2e e2e/alerts.e2e.ts --project=chromium --grep "Calm seed 42 crosses once"
```

[Full test suite](docs/testing.md#local-checks) · [Accessibility limits](docs/testing.md#186-stability-and-accessibility) · [Engineering decisions](docs/decisions.md) · [Guided demo](docs/release-readiness.md#guided-demo)

## AI-assisted development

I used Cline extensively to implement features, refactor code, write tests and prepare documentation. I defined the requirements, reviewed the proposed plans and approved changes.
