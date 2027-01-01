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

## From a price update to the screen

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

[Replay equivalence](development-log.md#141-correctness-before-performance)

## Source selection

The [server policy](../src/features/feed/mode.ts) gates live access. Demo uses simulated prices and candles without Binance requests or system notifications. A live outage must not show simulated replacements. For an authorized local live session, set `PULSE_MODE=live` and use `pnpm start -H 127.0.0.1` after building. **Try demo** opts out in the browser.

Vercel production requires both `PULSE_MODE=live` and `PULSE_REDISTRIBUTION_APPROVED=true`. In Preview only the generated `VERCEL_URL` hostname on `preview/binance-live` can opt in with `PULSE_MODE=live`. Keep Vercel Authentication enabled. Branch aliases and other previews stay in demo. The intercepted test transport is restricted to the local test server and an explicit request header. See [live data and scope](live-data.md) before publishing real data.

## Demo gallery

These are simulated markets, not exchange quotes. The local Demo uses Calm, seed 42 and DEMO14 / USDT. Each pair shows desktop (1440 × 900) and mobile (390 × 844). Open any image at full size. [Capture recipe](testing.md#capture-recipe) · [Light overview](images/overview-desktop-light.webp) · [Mobile overview](images/overview-mobile-dark.webp)

### Market overview

Each sparkline traces recent observations from this session. Select a card to open the pair, or inspect its sparkline without leaving the overview.

**Dark mode**

<p>
  <a href="images/overview-desktop-dark.webp"><img width="76%" src="images/overview-desktop-dark.webp" alt="Dark desktop dashboard showing six simulated markets with a price tooltip on the DEMO14 sparkline"></a>
  <a href="images/overview-mobile-dark.webp"><img width="22%" src="images/overview-mobile-dark.webp" alt="Dark mobile overview with the featured DEMO14 sparkline above the bottom navigation"></a>
</p>

**Light mode**

<p>
  <a href="images/overview-desktop-light.webp"><img width="76%" src="images/overview-desktop-light.webp" alt="Light desktop overview with sparklines for six simulated markets"></a>
  <a href="images/overview-mobile-light.webp"><img width="22%" src="images/overview-mobile-light.webp" alt="Light mobile overview with the featured DEMO14 sparkline above the bottom navigation"></a>
</p>

### Line

Follow closing prices across 120 one-minute intervals. The horizontal axis shows time in UTC.

**Dark mode**

<p>
  <a href="images/line-desktop-dark.webp"><img width="76%" src="images/line-desktop-dark.webp" alt="Dark desktop line chart of DEMO14 closes in USDT beside the order book"></a>
  <a href="images/line-mobile-dark.webp"><img width="22%" src="images/line-mobile-dark.webp" alt="Dark mobile Chart tab showing 120 one-minute closes and a text summary"></a>
</p>

**Light mode**

<p>
  <a href="images/line-desktop-light.webp"><img width="76%" src="images/line-desktop-light.webp" alt="Light desktop line chart of DEMO14 closes in USDT beside the order book"></a>
  <a href="images/line-mobile-light.webp"><img width="22%" src="images/line-mobile-light.webp" alt="Light mobile Chart tab showing 120 one-minute closes and a text summary"></a>
</p>

### Candles

Inspect a candle to see its open, high, low and close. Both views show the last 24 one-minute candles.

**Dark mode**

<p>
  <a href="images/candles-desktop-dark.webp"><img width="76%" src="images/candles-desktop-dark.webp" alt="Dark desktop candlestick chart with a selected candle and its four prices"></a>
  <a href="images/candles-mobile-dark.webp"><img width="22%" src="images/candles-mobile-dark.webp" alt="Dark mobile chart with 24 candles and a price tooltip"></a>
</p>

**Light mode**

<p>
  <a href="images/candles-desktop-light.webp"><img width="76%" src="images/candles-desktop-light.webp" alt="Light desktop candlestick chart with a selected candle and its four prices"></a>
  <a href="images/candles-mobile-light.webp"><img width="22%" src="images/candles-mobile-light.webp" alt="Light mobile chart showing 24 simulated one-minute candles for DEMO14/USDT"></a>
</p>

### Order Book

Compare the ten best asks and bids on either side of the spread. The book sits beside the chart on wide screens and has its own tab on mobile.

**Dark mode**

<p>
  <a href="images/book-desktop-dark.webp"><img width="76%" src="images/book-desktop-dark.webp" alt="Dark desktop order book with asks, spread and bids beside five-minute candles"></a>
  <a href="images/book-mobile-dark.webp"><img width="22%" src="images/book-mobile-dark.webp" alt="Dark mobile Order Book tab with simulated asks above the spread and bids below"></a>
</p>

**Light mode**

<p>
  <a href="images/book-desktop-light.webp"><img width="76%" src="images/book-desktop-light.webp" alt="Light desktop order book with asks, spread and bids beside five-minute candles"></a>
  <a href="images/book-mobile-light.webp"><img width="22%" src="images/book-mobile-light.webp" alt="Light mobile Order Book tab with simulated asks above the spread and bids below"></a>
</p>

### Screener

[![Demo market table with search, movement filter, favorites and alert shortcuts](images/screener.png)](images/screener.png)

### Market detail

[![DEMO14 against USDT with a one-minute close chart, interval selector and simulated order book](images/detail.png)](images/detail.png)

### Crossing alert

For the simulated crossing and its limits, see [Try the alert](../README.md#try-the-alert).

[![DEMO1 crosses 100 at 101 USDT and returns to 99 with one triggered alert](images/alert.png)](images/alert.png)
