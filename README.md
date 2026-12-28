# Pulse

Track crypto markets, save pairs and catch price crossings in your browser, using Binance Spot data or a repeatable simulation.

[Open Pulse](https://pulse-lyart-ten.vercel.app/) · [Charts & market views](#charts--market-views) · [Demo gallery](docs/architecture.md#demo-gallery) · [Run locally](#run-locally) · [![Pulse checks on main](https://github.com/lucaasmgva/pulse/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/lucaasmgva/pulse/actions/workflows/ci.yml)

- Search the [screener](docs/architecture.md#screener), star a pair and open its [1m or 5m chart](docs/architecture.md#market-detail).
- Check the age of each quote, even when the connection looks healthy.
- Set a browser-local alert or switch to Burst to explore 300 simulated markets.

## Charts & market views

Local demo · Calm · seed 42 · DEMO14 / USDT. Simulated data, not investment advice.
Select any screenshot to open it at full size. Desktop (1440 × 900) is on the left and mobile (390 × 844) on the right.

### Dark mode

**Market overview.** Each sparkline traces recent observations from this session. Select a card to open the pair, or inspect its sparkline without leaving the overview.

<p>
  <a href="docs/images/overview-desktop-dark.webp"><img width="76%" src="docs/images/overview-desktop-dark.webp" alt="Dark desktop overview with sparklines for six simulated markets"></a>
  <a href="docs/images/overview-mobile-dark.webp"><img width="22%" src="docs/images/overview-mobile-dark.webp" alt="Dark mobile overview with the featured DEMO14 sparkline above the bottom navigation"></a>
</p>

**Line.** Follow closing prices across 120 one-minute intervals. The horizontal axis shows time in UTC.

<p>
  <a href="docs/images/line-desktop-dark.webp"><img width="76%" src="docs/images/line-desktop-dark.webp" alt="Dark desktop line chart of DEMO14 closes in USDT beside the order book"></a>
  <a href="docs/images/line-mobile-dark.webp"><img width="22%" src="docs/images/line-mobile-dark.webp" alt="Dark mobile Chart tab showing 120 one-minute closes and a text summary"></a>
</p>

**Candles.** Inspect a candle to see its open, high, low and close. Both views show the last 24 one-minute candles.

<p>
  <a href="docs/images/candles-desktop-dark.webp"><img width="76%" src="docs/images/candles-desktop-dark.webp" alt="Dark desktop candlestick chart with a selected candle and its four prices"></a>
  <a href="docs/images/candles-mobile-dark.webp"><img width="22%" src="docs/images/candles-mobile-dark.webp" alt="Dark mobile chart with 24 candles and a price tooltip"></a>
</p>

**Order Book.** Compare the ten best asks and bids on either side of the spread. The book sits beside the chart on wide screens and has its own tab on mobile.

<p>
  <a href="docs/images/book-desktop-dark.webp"><img width="76%" src="docs/images/book-desktop-dark.webp" alt="Dark desktop order book with asks, spread and bids beside five-minute candles"></a>
  <a href="docs/images/book-mobile-dark.webp"><img width="22%" src="docs/images/book-mobile-dark.webp" alt="Dark mobile Order Book tab with simulated asks above the spread and bids below"></a>
</p>

<details>
<summary><strong>Light mode · compare all four views</strong></summary>

**Market overview**

<p>
  <a href="docs/images/overview-desktop-light.webp"><img width="76%" src="docs/images/overview-desktop-light.webp" alt="Light desktop overview with sparklines for six simulated markets"></a>
  <a href="docs/images/overview-mobile-light.webp"><img width="22%" src="docs/images/overview-mobile-light.webp" alt="Light mobile overview with the featured DEMO14 sparkline above the bottom navigation"></a>
</p>

**Line**

<p>
  <a href="docs/images/line-desktop-light.webp"><img width="76%" src="docs/images/line-desktop-light.webp" alt="Light desktop line chart of DEMO14 closes in USDT beside the order book"></a>
  <a href="docs/images/line-mobile-light.webp"><img width="22%" src="docs/images/line-mobile-light.webp" alt="Light mobile Chart tab showing 120 one-minute closes and a text summary"></a>
</p>

**Candles**

<p>
  <a href="docs/images/candles-desktop-light.webp"><img width="76%" src="docs/images/candles-desktop-light.webp" alt="Light desktop candlestick chart with a selected candle and its four prices"></a>
  <a href="docs/images/candles-mobile-light.webp"><img width="22%" src="docs/images/candles-mobile-light.webp" alt="Light mobile chart with 24 candles and a price tooltip"></a>
</p>

**Order Book**

<p>
  <a href="docs/images/book-desktop-light.webp"><img width="76%" src="docs/images/book-desktop-light.webp" alt="Light desktop order book with asks, spread and bids beside five-minute candles"></a>
  <a href="docs/images/book-mobile-light.webp"><img width="22%" src="docs/images/book-mobile-light.webp" alt="Light mobile Order Book tab with simulated asks above the spread and bids below"></a>
</p>

</details>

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

**Market gallery.** A single desktop screenshot hid the mobile tabs and chart controls. Pair lossless WebP captures by view and collapse the light set to keep the page shorter. The previews are small on phones, so each links to the original. Refresh the captures when the charts or navigation change.

In one sentence: Compare layouts side by side and expand the same demo in light mode.

**Home card navigation.** The pair name was a small target. Stretch its existing link over the card instead of adding a click handler or another tab stop. Keep the watchlist button and entire chart figure above the link. This preserves keyboard order and native link actions but makes quote text harder to select. Playwright checks mouse and touch targets; revisit stacking when adding controls.

In one sentence: Click the card to open the market, the star to save it, or the chart to inspect prices.

**Detail navigation.** Live detail left shortcuts at the top on phones. Reuse the Home dock and safe-area spacing instead of adding route-specific CSS. Keep the low-height fallback and revisit it if shortcut labels grow. The 48 px SVG return link replaces a font-dependent arrow; its label is visible on wider screens and accessible at every width. Playwright covers touch, keyboard and resizing, not physical devices.

In one sentence: Market navigation follows available screen space, not the price source.

**17.8 · First paint.** Measure card content before paint rather than waiting for the first resize callback. One synchronous layout read avoids a full-width chart shrinking into two columns. Recheck [layout shifts and keyboard readiness](docs/testing.md#178-integrated-review) when sizing changes.
**In one sentence:** Reserve space for the book before drawing the chart.

**17.7 · Local live depth.** [Partial Top 10](docs/live-data.md#local-depth) shares the price socket instead of opening another connection. This bounds traffic but requires independent acknowledgements and freshness. Local fixtures exercise both modes. This first version was local only.

**In one sentence:** A fresh order book says nothing about the age of a trade.

**17.7.1 · Production depth (off by default).** The owner confirmed coverage for public Top 10 display and approved rollout. Local fixtures test [separate server checks](docs/live-data.md#production-depth) so depth can be withdrawn without disabling charts. Recheck coverage if the source, audience or regions change.
**In one sentence:** A working feed is not permission to publish it.

**Correction · CI #52.** The wide sidebar could briefly force 372 px into a 360 px viewport. Let CSS stack the panels before the tabs update rather than clipping content or delaying the check. Recheck the transition if the sidebar minimum or breakpoint changes.
**In one sentence:** The layout must fit before JavaScript finishes resizing it.

**17.6 · Demo detail.** [Chart and Order Book](docs/decisions.md#176-demo-detail) share one layout. Use tabs below 1,056 content pixels rather than squeezing two panels together. Recheck that threshold if the controls or number formats change. Live depth remains out of scope.
**In one sentence:** Keep the history session, not a hidden chart, while reading simulated offers.

**17.5 · Order book panel.** The [isolated panel](docs/decisions.md#175-order-book-panel) uses available width rather than viewport size to keep exact prices readable. Recheck the 400 px minimum for mirrored tables when integrating the sidebar.
**In one sentence:** Stack the sides when four columns would crowd the numbers.

**17.4 · Partial order book.** Use [whole Top 10 snapshots](docs/decisions.md#174-partial-order-book) instead of reconstructing a full book. This bounds work but excludes deeper liquidity. The model and simulator are isolated; revisit the limit only if deeper coverage is required.
**In one sentence:** Each update replaces both sides so the spread never combines offers from different snapshots.

**17.3 · Chart type.** Switch between Line and Candles on the same history instead of opening a second feed. Narrow panels initially favor 24 candles for readability unless you picked a window. Review the cutoff if panel widths change. [Inspection checks](docs/testing.md#173-chart-inspection).
**In one sentence:** Changing the view changes the drawing, not the data subscription.

**17.2 · Candle rendering.** A closing price cannot reconstruct the high or low. The [isolated SVG variant](docs/decisions.md#172-ohlc-rendering) reuses the detail scales instead of introducing a second chart engine. Review narrow bodies at 120 candles before exposing a selector. The app still opens in Line.
**In one sentence:** A candle draws the four observed prices, not an estimate from the line.

**17.1 · Detail baseline.** A chart frame does not prove the cursor works. Keep the [E4 baseline and separate interaction checks](docs/testing.md#171-detail-baseline) rather than timing a scripted screenshot. This costs a second pass but preserves comparable timings. Recheck when the detail layout or streams change.
**In one sentence:** Measure when the curve appears and separately verify that someone can inspect it.

**Market overview and chart inspection.** The logo alone did not identify the way back to the charts. Market overview links to the existing section. Hover, touch or focus a chart and use the arrow keys, Home, End or Escape. A shared cursor selects actual observations instead of interpolating prices or loading Recharts on the dashboard. This adds a tab stop per chart. Only detail candles have opening times; revisit card timestamps if their data contract changes. Browser tests cover chart navigation and the return from detail.
**In one sentence:** The cursor shows a recorded price, not an estimate between observations.

**16.4 · Stable mobile layout.** During hydration, shortcuts moved from the header to the bottom bar. A signed change could also wrap below the price on the next tick. Choose the bar position by route and mode, but expose only available destinations. Narrow cards reserve space for the change and snapshot metadata instead of hiding either. This costs some vertical space. The 360px browser regression compares the second card before and after hydration. Recheck if destinations, quote formats or labels change. [Local measurements and limits](docs/testing.md#164-layout-check). **In one sentence:** The first live update should change the quote, not move the next market.

**16.3 · Correction to 16.2.6.** Equal card size should not imply a shared asset color. Watchlist now preserves the overview tone by symbol and uses canonical detail links. The previous fixture repeated one series; the regression compares distinct curves across reversed favorites. The screener keeps its 48px virtual rows and horizontal scroll instead of duplicating mobile rows or fetching per-row histories. Signed movement badges and grouped controls separate live values from ranking controls. Alert fields adapt to panel width, not viewport width. Revisit row measurement if content needs wrapping; real mobile keyboard behavior still needs device verification. **In one sentence:** Favorites share a layout, not a price series or an accent.

**16.2.6 · Correction to 16.2.5.** Position implied a ranking among favorites. Watchlist now gives every available pair the featured style and detail role in an equal-sized grid. This takes more vertical space than compact cards but reuses their components and six-history budget. The overview keeps its hierarchy. Browser checks cover a second favorite, reload and returning to all pairs. Revisit density if the page size changes. **In one sentence:** Favorites share one visual priority without changing editorial highlights.

**16.2.5 · Correction to 16.2.4.** The detail heading still used the asset palette even when its chart was featured. Both the initial snapshot and the active detail now set one shared tone on the section. A BTC override would break reordered watchlists. The browser regression checks promotion, reload, demotion and direct links. Revisit inheritance if the heading moves outside the section. **In one sentence:** The monogram and chart follow the same card role, not a fixed ticker.

**16.2.4 · Correction to 16.2.3.** Making every detail blue lost the connection to secondary cards. Detail now uses the same palette as the board. Direct links follow the default highlights. Only when a card changes roles does its link carry `?chart=featured` or `?chart=secondary`, so a reload keeps the color without storing watchlist contents or accepting arbitrary CSS. Revisit this if the board adds more chart roles. **In one sentence:** The featured chart is blue; other charts keep their asset color across navigation.

**16.2.3 · Correction to 16.2.2.** The featured monogram now matches the blue chart, while the green Pulse link stays transparent even on the current page. Detail uses the same blue and fade. Rather than add another series, the SVG fill follows the line chart's scales and closes each continuous run separately. This keeps missing candles blank but requires checking alignment after changes to the scales or interpolation. **In one sentence:** The charts share a visual treatment, not a time window or a data source.

**16.2.2 · Correction to 16.2.1.** Tinting the entire first card competed with the price, and matching its chart to the monogram turned BTC history amber. The first card now uses the standard surface and a blue area chart. Secondary charts still follow the asset. Recheck the contrast in both themes if the surface changes. **In one sentence:** Blue identifies the featured chart, not the asset or its return.

**16.2.1 · Correction to the single-blue treatment below.** Each line now matches its asset monogram, even after reordering. Secondary fills appear only on small screens to keep the desktop grid legible. Colors can repeat, so the symbol identifies the pair. The detail groups both controls above the plot and moves the summary below it. Recheck first-screen visibility with long prices and warnings. **In one sentence:** Color links a line to its asset, not to a return measured over a different window.

**16.2 · Market prices and history.** A rising ticker can have a falling sparkline. The signed badge compares the rolling 24h prices, while the line shows only the labelled observations or minute candles. A single blue SVG avoids implying that both windows agree and keeps Recharts off the overview. The detail shows the latest candle’s exact OHLC separately from the market quote. The DifferentWindows story illustrates the distinction. Revisit the labels if the history source or window changes. In one sentence: the badge, line and candle describe different measurements.

**16.1 · Responsive overview.** Six equal panels pushed market search below the first desktop viewport. The overview now emphasizes the first visible pair in saved or editorial order and gives the sixth a full row on wide screens. CSS adapts one set of cards and shortcuts instead of mounting separate mobile and desktop trees. The 66rem table keeps the full width until the tools can fit beside it. Recheck this trade-off if the table columns or the six-card history budget change. Compare the [earlier layout](docs/images/dashboard.png) with the [current overview](#dark-mode).

**In one sentence:** Change the space each pair gets, not which pairs receive data.

**CI · Playwright time budget.** [Run #41](https://github.com/lucaasmgva/pulse/actions/runs/51972590589) hit the shared 240-second limit after 155 passes, leaving seven tests unrun. Instead of raising the local timeout, CI runs Chromium, Firefox and WebKit sequentially, stopping at the first failure. Each invocation gets 240 seconds and restarts the test servers. The job still has a 15-minute limit. Recheck coverage when adding a project and review durations if a browser approaches its limit. **In one sentence:** A slow browser no longer consumes the next browser’s test budget.

The repository homepage now matches the address verified against the deployment and [browser smoke check](docs/development-log.md#153-external-verification). Repeat both checks when the alias or revision changes. **In one sentence:** CI tests a commit; a browser checks what the public URL serves.

The chart now uses responsive sizing directly on `LineChart` rather than guessing its initial dimensions. [The regression test](docs/development-log.md#153-external-verification) checks for sizing warnings and visible curves. Recheck both when changing the layout or upgrading Recharts.

Live prices cannot reliably demonstrate a crossing on cue. The [guided demo](docs/release-readiness.md#guided-demo) uses a fixed seed instead. It shows how alerts work, not whether an exchange is reachable. Recheck the steps when controls or simulation defaults change.

Instead of mixing old deployment reports into setup instructions, this guide links to [dated evidence](docs/development-log.md#151-documentation-and-demo-captures). Refresh the screenshots when the UI changes. [Decision history and alternatives](docs/decisions.md).

**In one sentence:** A price card can skip an intermediate update; an alert cannot.

## Limits and deployment history

Alerts cover observed events while the page runs. Gaps can hide crossings, and two tabs can both announce one. [Stability and screen reader limits](docs/development-log.md#144-stability-and-accessibility) · [Live data restrictions](docs/live-data.md).

**Last recorded deployment check:** 2026-12-26 UTC (provider clock), `6479317`. [Pulse](https://pulse-lyart-ten.vercel.app/) returned HTTP 200 in live mode. BTCUSDT streamed at both 1m and 5m, with chart sizing warnings during loading. The badge tracks main, not the served revision. [Earlier HTTP 500 and recovery](docs/development-log.md#111-baseline) · [Local screenshots at 9372b47](docs/development-log.md#151-documentation-and-demo-captures).
