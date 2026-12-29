# How Pulse handles market data

## Server and browser boundaries

The Next.js App Router layout reads the theme cookie and bootstraps a validated source and snapshot. The proxy supplies a nonce and a source-specific connection policy. Market detail metadata and Open Graph images use the active catalog. The theme picker writes and verifies the cookie so the next server render can use it.

| Path                                     | What it does                                                                        | What it cannot do                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Server snapshot and `/api/snapshot`      | Supply initial quotes or reconcile state after a gap                                | Trigger an alert or prove that a stream is fresh               |
| Demo generator or live miniTicker stream | Validate each item in order, evaluate rules, then publish price changes per message | Infer a crossing during missing data                           |
| `/api/klines` and candle subscription    | Provide history and updates for the selected pair and interval                      | Change a miniTicker reference or a rule                        |
| Browser storage                          | Keep watchlists and rules separate by source                                        | Guarantee atomic edits or exactly one notification across tabs |

One market session per tab serves the overview, screener and detail. Changing a route does not create a new price source. After a discontinuity, the next valid observation establishes a reference, not a crossing. A triggered rule stays triggered until explicitly rearmed. Connection state and individual quote age are separate signals.

In the screener, prices can change while rankings stay fixed. Use **Refresh rankings** to compare again. Favorites can span the catalog; the overview mounts only six cards at a time. If stored preferences changed elsewhere, the affected store stops writing. Reload to see saved values, then reapply local edits. [Why not merge?](decisions.md#144-stability-and-accessibility)

## Source selection

The [server policy](../src/features/feed/mode.ts) gates live access. Demo uses simulated prices and candles without Binance requests or system notifications. A live outage must not show simulated replacements. For an authorized local live session, set `PULSE_MODE=live` and use `pnpm start -H 127.0.0.1` after building. **Return to demo** opts out in the browser.

Vercel production requires both `PULSE_MODE=live` and `PULSE_REDISTRIBUTION_APPROVED=true`. In Preview only the generated `VERCEL_URL` hostname on `preview/binance-live` can opt in with `PULSE_MODE=live`. Keep Vercel Authentication enabled. Branch aliases and other previews stay in demo. The intercepted test transport is restricted to the local test server and an explicit request header. See [live data and scope](live-data.md) before publishing real data.

## Demo gallery

Local Demo, not exchange quotes. Overview and detail: [18.7 candidate](testing.md#187-candidate-audit). The screener and crossing examples are historical Demo captures from `fb83eb5`. [Both themes](../README.md#charts--market-views) · [Capture recipe](testing.md#capture-recipe)

### Light theme

![Light overview with six simulated USDT markets and their recent observations](images/overview-desktop-light.webp)

### Mobile

![Dark mobile overview with a featured price, compact second market and bottom shortcuts](images/overview-mobile-dark.webp)

### Screener

![Demo market table with search, movement filter, favorites and alert shortcuts](images/screener.png)

### Market detail

![DEMO14 against USDT with a one-minute close chart, interval selector and simulated order book](images/detail.png)

### Crossing alert

![DEMO1 crosses 100 at 101 USDT and returns to 99 with one triggered alert](images/alert.png)
