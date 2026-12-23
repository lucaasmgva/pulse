# Pulse

Personal crypto market dashboard, milestone 10 (V4.3.1). **[Pulse](https://pulse-lyart-ten.vercel.app/)** — explore six featured cards, browser-local alerts and watchlist, feed diagnostics and a searchable market table. Select a card’s pair name for 1m and 5m candles. The last recorded production check at `45492ee` showed Binance history on all six cards. Use Return to demo for simulated data (30 Calm or 300 Burst markets). For local live mode set `PULSE_MODE=live` and run `pnpm start -H 127.0.0.1` after building. Alerts can only cover observed events while the page runs. Check source availability, terms and redistribution rights before publishing real data.

Informational only, not investment advice

## Run locally

**Preview branch exception:** Only the generated deployment hostname (`VERCEL_URL`) on `preview/binance-live` can opt into hosted live testing with `PULSE_MODE=live` in Preview. Keep Vercel Authentication enabled. Branch aliases and other previews remain demo.

Use Git, Node 26.14.0 and pnpm 12.26.0. No API keys are needed. Set `NEXT_TELEMETRY_DISABLED=1` in the shell first. PowerShell:

```powershell
$env:NEXT_TELEMETRY_DISABLED='1'
pnpm install --frozen-lockfile
pnpm dev
```

Open localhost:3000. Stop development before checking production. `prepare` configures Husky; the pre-commit hook runs lint-staged on supported source/config files. The full checks are:

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm e2e
pnpm storybook:build
pnpm audit
pnpm start
```

GitHub Actions runs frozen install, type generation + strict TypeScript, Biome (formatting and warnings included), offline domain tests, production build and Playwright with axe plus a Storybook build on push and pull requests. CI installs browsers with `--with-deps`. Locally install the browsers once per Playwright version. The E2E runner starts and stops its own servers on loopback ports 31725 (demo) and 31726 (live fixtures). Audit is a separate registry-dependent check: inspect severity, exposure and mitigations, not just the exit code. Never treat network failure as clean.

## Architecture

```text
Server (Node / Vercel)                          Browser
─────────────────────                           ───────
layout.tsx                                      Diagnostics (client)
  ├ readTheme() → cookie                          ├ PULSE_MODE=demo → Demo component
  ├ readDashboard() → snapshot                    │   ├ startDemo(seed, profile) → simulated feed
  ├ bootstrap() → validated source                        │   ├ market store (Zustand) ← miniTicker events
  └ CSP proxy (nonce, connect-src by mode)        │   ├ alert evaluator ← price before publication
                                                  │   ├ preferences (localStorage) ← config + triggers
coin/[symbol]/page.tsx                            │   └ Board / Screener / Detail / AlertPanel
  ├ generateMetadata + OG image                   │
  └ market name from active catalog               ├ PULSE_MODE=live → Live component
                                                  │   ├ catalog from server; /api/snapshot refreshes prices
/api/snapshot → demo fixture or REST proxy        │   ├ createLiveFeed() → WebSocket to Binance
/api/klines  → demo candle history                │   ├ same market store + alert evaluator
                                                  │   └ Board / Screener / Health / AlertPanel / Detail
Theme: cookie → server HTML → CSS color-scheme    │
       ThemePicker → write and verify cookie      │ PULSE_E2E=1 → Intercepted (test-only loopback)
```

## Decisions

**14.4 - Stability and accessibility.** Correction: the two-tab test reproduced stale writes overwriting newer favorites and alerts. Each store now compares the saved value before writing. On conflict, changes stay local: note them before reloading, then reapply them. This costs a read per write but avoids silently merging rules or changing triggers. Simultaneous writes can still race and both simulators can announce the same rule. Revisit if atomic updates or exactly-once delivery become requirements. [Measurements and manual checklist](docs/development-log.md#144-stability-and-accessibility) · [Decision](docs/decisions.md#144-stability-and-accessibility).

Reconnects added listeners even on a static page. Keep one driver connection through both heap censuses and check suspension afterward rather than subtracting an estimated overhead. In the [single-connection run](bench/stability-2026-12-23T19-41-41.jsonl), five of eight matched positions still showed increasing post-GC heap. Inspect retaining paths if growth persists. Separating keyboard traversal from screenshots and axe preserved coverage without raising timeouts (162/162 locally).

Keyboard activation of Run crossing used to lose focus when the button disabled itself. Return focus to Prepare 99 and update existing status regions instead of mounting populated warnings. The automated checks cover focus and accessible text, not actual speech. Revisit with a human screen reader sample when available.

In one sentence: Keep focus predictable and report conflicts without silently overwriting data or changing alert rules.

**14.3 - Automatic detail entry.** Keep the current split while investigating slow transitions. The home page avoided the chart chunk, but 32/40 synthetic Details navigations took over 200 ms to reach the observed frame. A second click changes the task, so historical results cannot justify reverting. Review after a loading or bundling change; [script budgets and timing results](docs/bench-14-3.md) are advisory. Three E2E tests used `page.clock` to decouple from real-time scheduling jitter that caused spurious feed interruptions; see the [correction](docs/decisions.md#143-automatic-detail-entry).

In one sentence: Measure the full path to the curve separately from reopening an already loaded chart.

**14.2 - Publication, subscriptions and table size.** Keep `message`: `frame` missed the 20% processing target on the priority proxy. Granular subscriptions reduced renders but did not consistently improve synthetic interactions. In Burst, virtualization reduced table descendants from 3,315 to 150. Revisit with a changed workload or rendering path. See the [protocol, raw trials and results](docs/bench-14-2.md).

In one sentence: Publish once per packet, subscribe narrowly and limit mounted rows without assuming less work always feels faster.

**14.1 - Correctness before performance.** Matching final prices can hide a missed crossing or a lost sample. Compare ordered traces and the actual card history collector instead of timing first. Six deterministic checks add fixture work, not browser performance evidence. Repeat the [baseline](docs/decisions.md#141-correctness-before-performance) when the feed or harness changes.

**In one sentence:** Publish less often only if the same events still produce the same decisions and history.

**12.3 - Screener and alert forms.** Prices can change while the ranking stays fixed. Show its UTC capture time beside the controls rather than sorting on every tick. Mobile users scroll one table instead of losing columns. Revisit the [layout and alert feedback](docs/decisions.md#123-screener-and-alert-forms) if device testing reveals hidden actions.

**In one sentence:** Refresh rankings updates the comparison, not the feed.

**Correction (CI #29):** The isolation test accepted a previous market’s candle response. Match the requested symbol before checking the payload instead of accepting the first response. The [local replay](docs/decisions.md#123-screener-and-alert-forms) adds one demo request. Revisit the time budget if CI still times out.

**In one sentence:** Check which request finished before judging its answer.

**Correction (CI #30):** The suite reached 240 seconds with ten tests left and no individual failure. Advance the browser clock through feed silence and check focus and outline together. Keep real server deadlines and paint sampling windows instead of shortening the checks. Revisit [runner timing](docs/development-log.md#123-screener-and-alert-forms) if the limit recurs.

**In one sentence:** Simulate the passage of time, not the recovery result.

**12.2 - Cards and charts.** Actions below each card moved with its content. Put the watchlist star beside the pair link instead of making the entire card clickable. Long labels can add height, but neither control covers the other. Revisit if [zoom or keyboard checks](docs/decisions.md#122-cards-and-charts) show clipping or lost focus.

**In one sentence:** The header holds the actions; the footer explains how recent this pair’s price is.

**13.3 - Contextual alerts.** Instead of scrolling through a long list or maintaining a custom combobox, use **Set alert** in the screener or detail, or filter markets in **Price alerts**. A partial match needs an explicit selection. The same panel protects unsaved edits and uses the existing miniTicker evaluator. Native selection adds a step; revisit if [keyboard or touch testing](docs/decisions.md#133-contextual-alerts) reveals a barrier.

**In one sentence:** The shortcut selects a market, never a price or a trigger.

**13.2 - Market search.** Alphabetical order used to put BNSOLUSDT ahead of SOLUSDT even for an exact search. [Rank matches](docs/decisions.md#132-market-search) by exact pair, exact base, prefix, then substring. Choosing a column overrides relevance until you select **Use relevance**. This costs an extra sort but needs no fuzzy-search library. Revisit if larger catalogs slow interaction.

**In one sentence:** The exact pair comes first unless you choose a column order.

**13.1 - Catalog watchlist.** Use the star in Market screener or Watchlist on a card or detail to save any eligible pair. Open Watchlist to page through saved pairs, including unavailable ones. Show all pairs returns to the highlights; the full catalog is in the screener. Instead of fetching every saved chart, mount six at once. This adds page changes but keeps the [history budget](docs/decisions.md#131-catalog-watchlist). Revisit if measured navigation costs outweigh the savings.

**In one sentence:** Six is the number of visible cards, not the number of pairs you can save.

**12.1 - Market navigation.** Pulse links to the overview. The screener follows the cards, with shortcuts to alerts, feed health and the demo simulator when available. Instead of a drawer, visible links wrap on small screens. This costs space above the first card but avoids hiding connection warnings. [Review the layout](docs/decisions.md#121-market-navigation) when watchlists and search change.

**Correction (CI #22):** The overview can be visible before its URL changes. Check the destination before testing theme persistence rather than extending the cookie timeout. [Revisit if WebKit fails again](docs/development-log.md#121-structure-and-hierarchy); local timing does not establish the CI cause.

**Correction (CI #23):** Navigation and selection passed, but the cookie check still failed. A simulated silent write lost the preference without warning. Use one synchronous write and read per explicit choice instead of relying on exceptions. Warn when the choice is temporary. [Revisit](docs/decisions.md#121-market-navigation) if browser and server results disagree.

**In one sentence:** Applying a theme and saving it for the next page are different outcomes.

**In one sentence:** Keep market tasks first and diagnostics one link away, without restarting the feed.

**11.4 - Price age and history requests.** [Local measurements](docs/development-log.md#114-freshness-and-traffic) found two history requests on direct live detail entry and another request on focus after a rate limit. Reuse the initial snapshot rather than blocking HTML on extra requests. Stagger card reads by up to one second; [revisit the six-card budget](docs/decisions.md#114-price-age-and-history) before adding more.

**In one sentence:** A recent arrival does not prove a recent price, and loading a chart should not delay the price.

**11.3 - Document security.** Generic 404 pages lacked the market pages' protection. Cover unknown routes and use a styled error page instead of allowing inline styles across production. The broader matcher adds work; [review coverage](docs/decisions.md#113-document-policy) when routes or rendering change.

**In one sentence:** A missing page should receive the same script protections as the dashboard.

**11.2b - Demo isolation.** Browser checks alone miss server requests. The [isolation suite](e2e/isolation.e2e.ts) starts temporary loopback servers on ports 31727 and 31728 and checks both sides. This costs extra startup time; revisit the [coverage](docs/decisions.md#112b-demo-isolation) when transports change.

**In one sentence:** Verify a useful demo response and count attempts, not just successful connections.

**11.2a - Live data.** Keep the [recorded owner decision](docs/live-data.md) separate from deployment approval. A successful connection cannot establish redistribution rights. Recheck scope and region before a new release; if coverage is insufficient, prefer demo even though live alerts stop.

**In one sentence:** Approval for a use of data is not approval to deploy.

**11.1 - Baseline and traceability.** The previous README mixed 42 headings of setup, decisions and historical checks. Instead of one long timeline, keep the [decision record](docs/decisions.md) and [development log](docs/development-log.md#111-baseline) separate. This adds cross-links; revisit if a decision becomes hard to match to its evidence. The baseline distinguishes local checks, GitHub Actions and the last deployment observation.

**In one sentence:** A successful build does not verify a public deployment.

The server selects the source. Production live requires both `PULSE_MODE=live` and `PULSE_REDISTRIBUTION_APPROVED=true`. Valid miniTicker events reach alerts before message publication; candles supply chart history only. The documented production address above differs from GitHub About; current alias ownership has not been rechecked.
