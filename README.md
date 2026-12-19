# Pulse

Personal crypto market dashboard, milestone 10 (V4.3.1). **[Pulse](https://pulse-lyart-ten.vercel.app/)** — explore six featured cards, browser-local alerts and watchlist, feed diagnostics and a searchable market table. Open **Details** for 1m and 5m candles. Production served Binance at `d08ff6b`. Use Return to demo for simulated data (30 Calm or 300 Burst markets). For local live mode set `PULSE_MODE=live` and run `pnpm start -H 127.0.0.1` after building. Alerts can only cover observed events while the page runs. Check source availability, terms and redistribution rights before publishing real data.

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

GitHub Actions runs frozen install, type generation + strict TypeScript, Biome (formatting and warnings included), offline domain tests, production build and Playwright with axe on push and pull requests. CI installs browsers with `--with-deps`. Locally install the browsers once per Playwright version. The E2E runner starts and stops its own server on loopback port 31725. Audit is a separate registry-dependent check: inspect severity, exposure and mitigations, not just the exit code. Never treat network failure as clean.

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
       ThemePicker → cookieStore || document.cookie│ PULSE_E2E=1 → Intercepted (test-only loopback)
```

## Decisions: milestone 10 - Final evidence and live selector

**Correction (2026-12-19):** The owner subsequently confirmed redistribution requirements were met. Production at `d08ff6b` served Binance snapshots and live prices. Earlier notes about pending activation describe previous checks. The following card change is local only.

**Quiet pairs.** In one roughly 17-second production session BTC had 14 observations, NEO zero and QTUM one. A session-only line needs two. Live cards now request up to 60 contiguous one-minute Binance closes through the validated Details loader. The last close is provisional. TanStack Query caches by pair and window for the board, with one minute of freshness and two minutes of inactive retention. Up to six displayed cards refresh once per minute in the foreground, not on each tick. An initial failure or gap falls back to labeled session samples. A failed refresh retains the chart with a warning and stops periodic requests until recovery, e.g. refocus after staleness. Revisit if request cost or chart lag becomes significant. No additional streams, invented points or changes to alert inputs. Demo stays session-only.

**Local evidence:** Uncommitted tree `20853d98672cba4313ba576db0099be02069edbf11a8d3818aca9cf9da32c4a2` (SHA-256 excluding README as below), based on `d08ff6b`, Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Frozen install, lint, typecheck, 87 Vitest tests, Next and Storybook builds, 69 Playwright tests across Chromium, Firefox and WebKit, and audit passed. One localhost Chromium live load: six HTTP 200 history responses, 60 SVG points per pair including NEO and QTUM, one WebSocket, no horizontal overflow at 360px. One desktop demo run of `node bench/lighthouse.mjs` (Calm, seed 42): home 100/100/100, detail 99/100/100; CLS 0.0013 and 0.0615 respectively, up from zero on detail. Script transfers 305945 and 404145 bytes, TTI 549 and 740 ms (manual comparison from report, no budget audit field). Not field metrics. Remote CI unverified for this change.

**In one sentence:** A quiet pair can show real minute history without claiming a fresh price update.

**Correction - automatic detail chart and hosted source selection (2026-12-19).** Opening Details now requests the asynchronous chart module without a second click. The home page still does not request it. The text summary, source caption, keyboard toggle and retry remain available. This trades a larger detail load for immediate chart discovery; revisit if measured detail responsiveness regresses. The historical E4 comparison retains click-to-open in its disposable copy only; the normal chart probe now measures reopening, not a cold click. Neither full benchmark was rerun. Production requires both PULSE_MODE=live and documented redistribution clearance (PULSE_REDISTRIBUTION_APPROVED=true); the latter is not configured. The protected preview stays separate. Revisit public activation only after rights and regional access are verified.

**Local evidence:** Uncommitted tree f9f6ddbc2a167a2d71a8b3c0dc4da80be0e37e6c43305357865869a2d4ba00cf (same SHA-256 method below), based on 146d013, Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Frozen install, lint, typecheck, 87 Vitest tests, build, 63 Playwright tests across Chromium/Firefox/WebKit, Storybook and audit (clean) passed. A localhost Chromium smoke against Binance showed 120 BTCUSDT candles at 1m and 5m without a Show chart click. Final mock tests also verify the live caption. One final desktop demo sample per route via node bench/lighthouse.mjs (Calm, seed 42): home and DEMO14USDT detail 100/100/100, CLS 0.0014 and 0 respectively. Earlier detail performance 93 and CLS 0.164 prompted a larger temporary placeholder. Not field data. Remote CI unverified; changes not deployed.

**In one sentence:** Load the chart on entry to Details, not on the dashboard or after an extra click.

**Mode selector - correction after 82c84d2.** The earlier live selector used an incompatible demo resnapshot and the full exchangeInfo response exceeded the 4,000,000-character guard before local filtering (18,259,016 characters in one probe). Instead of relaxing the guard, use symbolStatus=TRADING with showPermissionSets=false for the catalog (2,638,654 characters) and type=MINI for tickers (389,426). The server validates active USDT markets, seeds display-only prices and bounds startup to five seconds. A failed bootstrap shows retry and demo controls, not a simulated live session. The browser checks Binance time to bound event age and shares a combined socket across views. Only accepted miniTickers feed alerts. Klines use a separate direct REST history request and the same socket. The 3 s freshness and 5 s silence thresholds remain provisional, not a field calibration. Public live remains blocked pending permission and deployment-region validation. No new dependencies.

**In one sentence:** The server decides the data source; the client renders the same components regardless.

**Local recovery evidence (2026-12-19).** Uncommitted tree based on `82c84d2`, SHA-256 `c3912ecc1d7a259c2ffe301b199d4a11bd74ab1a66c97763add0498f0f5215b4` (sorted nonignored tracked and untracked paths except README, each path + NUL + file bytes). Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Frozen install, lint, typecheck, build, Storybook and 85 Vitest tests passed; audit clean (0). `pnpm e2e --reporter=list`: 63 passed across Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2, including demo axe scans and isolated mock REST/WS tests. An earlier WebKit run matched six demo cards during navigation; the corrected assertion waits for BTC and verifies only one card remains. The test process substitutes server REST without enabling a production mock endpoint.

One final Chromium smoke (`PULSE_MODE=live`, `next start -H 127.0.0.1 -p 34782`, real public data, no seed) returned HTTP 200, Connected/Fresh and 120 BTCUSDT candles per interval, with 1m and 5m events observed on one socket. An earlier run showed Unknown despite inbound frames; clock sampling now retries once on slow reads. This is not a sustained availability or latency guarantee. `node bench/lighthouse.mjs`, desktop demo, one final local sample per route: home and DEMO14USDT detail each 100/100/100 performance/accessibility/best practices, CLS 0.0013 and 0 respectively. The first detail run scored 78 performance (CLS 0.573); reserving space only until hydration replaced the permanent skeleton. Subprocess failures now count as failed attempts. These lab samples are not field INP. Remote CI, current deployment and redistribution clearance remain unverified.

**E1 final review.** The three-policy equivalence replay (`item`, `message`, `frame`) passes on `calm`, `proxy` and `burst` profiles after all milestones. The decision to keep `message` publication remains: no reproducible processing advantage from `frame` on the priority synthetic proxy, delayed p95 latency and insufficient evidence to justify the scheduling complexity. The previous card-level E1 measurements from milestone 4 and engine-only measurements from checkpoint 2.6 are unchanged and documented above. No new E1 card measurements were taken because the card rendering path and selector strategy are identical to milestone 4; repeating would not produce independent evidence.

**In one sentence:** Message publication still wins on balance; frame deferred complexity without reliable savings.

**Demo walkthrough (≤ 3 minutes).** 0:00–0:30 open the deployed demo, observe six cards with snapshot prices and feed health showing Connected/Fresh. Toggle Burst (300 pairs in screener), search and sort. 0:30–1:00 click Details on a pair, inspect the automatic chart, switch interval, toggle 24 candles, observe streaming updates. 1:00–1:30 Prepare 99 and create an alert, Run crossing, observe the trigger announcement at 101 USDT while the market returns to 99. Edit, rearm and remove. 1:30–2:00 disconnect and reconnect, observe stale states and recovery. 2:00–2:30 switch themes, verify keyboard tab order, check 404 page. 2:30–3:00 run `pnpm test` to show 85 Vitest tests passing and point to E1–E4 results in the README.

### Milestone 10 evidence · 2026-12-19 (UTC-03:00)

**Correction:** The prior 45 browser tests did not exercise live initialization. A successful build did not establish that the deployed site worked. The last observed public response was HTTP 500; its server-side cause was not independently confirmed. This revision has not been deployed. Hosted WebKit persistence and remote CI remain unverified.

## Decisions: milestone 9 - Production readiness and observability

**Binance probe.** From `about:blank` in Chrome on the development machine, `fetch('https://data-api.binance.vision/api/v3/ping')` returned HTTP 200 and `new WebSocket('wss://data-stream.binance.vision/stream?streams=!miniTicker@arr')` fired `onopen`. The region does not block Binance public market endpoints. Live mode is technically reachable but **not activated**: an independent LLM-assisted review of the Binance Terms of Use, Vision data terms and API documentation found no explicit authorization or prohibition for displaying public market data on a free non-commercial dashboard. The US appears on the prohibited countries list for Binance services, though the `.vision` endpoints respond from US IPs. The scope of the CC BY-NC-SA 4.0 Vision dataset license over the API endpoints is unresolved (GitHub issue #502 unanswered). Without a clear affirmative, the project rules require demo-only delivery. The live adapter, CSP and flag are ready; activation requires confirmed terms or an official response.

**In one sentence:** The network path works; the legal path is unverified.

**CSP hardened.** The proxy now reads `PULSE_MODE` (default `demo`). Demo `connect-src` allows only `'self'`. Live mode would add `wss://data-stream.binance.vision` and `https://data-api.binance.vision`. Test mode adds the loopback WebSocket. Development adds `ws://localhost:*` and `'unsafe-eval'`. All other directives unchanged: no `unsafe-eval` in production, per-request nonce, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`. Verified on the deployed demo with Playwright: CSP present, no Binance endpoints, nonce rotated.

**In one sentence:** The browser cannot reach Binance unless the server operator explicitly opts in.

**Deploy.** Vercel project linked to `lucaasmgva/pulse`, auto-deploy on push to `main`. Node engine relaxed to `>=26.14.0` for hosted runtimes (local `.node-version` stays at 26.14.0). `PULSE_ORIGIN` set to `https://pulse-lyart-ten.vercel.app` for absolute OG image links. No `PULSE_E2E`, no `PULSE_MODE` override (defaults to demo), no API keys or secrets. Storybook, benchmarks and test fixtures are excluded from the production bundle by Next.js. The deployed CSP was confirmed by automated Playwright checks against the public URL.

**In one sentence:** The demo deploys from the same branch without secrets or live data.

**Sentry and telemetry.** Not activated. Sentry requires a production authorization, DSN and ingest endpoint in the CSP. To enable in the future: install `@sentry/nextjs`, configure with `SENTRY_DSN` environment variable, add the ingest origin to `connect-src` in the CSP proxy. Next.js telemetry is disabled via `NEXT_TELEMETRY_DISABLED=1` in CI and local scripts. No analytics, tracking or external monitoring is configured. Feed Health provides local diagnostics independent of any external service. Activation requires: (1) your authorization, (2) a Sentry account and project, (3) the DSN set in Vercel environment variables.

**In one sentence:** Observability is local-only until an external service is authorized.

**Pending items.** Binance terms and redistribution rights ambiguous (documented above). Live mode not activated in the public demo. Field performance metrics (INP, real-user CLS) require traffic and consent. No Sentry, no analytics, no background monitoring. Correction: WebKit theme persistence now works via `document.cookie` fallback when Cookie Store API is unavailable.

### Milestone 9 evidence · 2026-12-19 (UTC-03:00)

Deployed demo at [pulse-lyart-ten.vercel.app](https://pulse-lyart-ten.vercel.app/). Verified with Playwright against the public URL: CSP present with `connect-src 'self'` only, no `unsafe-eval`, per-request nonce, OG title correct, themes functional, 404 page working. Binance probe successful from the development machine. Local gates passed on commit `e139fa3`: 85 Vitest, 45 E2E/axe, Lighthouse 100/100/100, Storybook build, audit clean. CI [passed for e7c7450](https://github.com/lucaasmgva/pulse/actions/runs/50407326878); `0697413` and `e139fa3` CI unverified at time of writing.

## Decisions: milestone 8 - Quality consolidation

**Coverage review.** Mapped 85 Vitest tests (15 suites) and 45 Playwright/axe tests (2 E2E files × 3 browsers) against the milestone checklist: nominal, invalid, reconnect, delayed REST (429/retry), silent pair, source/generation, filters, alerts independent of route, keyboard/focus and axe scans. The new axe-all-routes test scans `/`, `/coin/DEMO14USDT` without chart, with chart and `/coin/INVALID` in one pass across all three browsers. No test gap justified adding RTL or MSW: all HTTP frontiers (`/api/klines` with 429, timeout, delayed responses) are already covered by Playwright with `page.route` interception; domain contracts by Vitest. Adding RTL would duplicate browser tests without testing real browser behavior.

**In one sentence:** Broad axe scans and existing E2E coverage satisfy the checklist without a third testing layer.

**Lighthouse CI.** `node bench/lighthouse.mjs` runs `pnpm dlx lighthouse@12.6.0` against the production build on loopback, using Playwright's Chromium. Not added to the lockfile: lighthouse 12.6.0 pulls 137 transitive packages including Puppeteer with 6 known vulnerabilities (extract-zip path traversal, basic-ftp DoS). Keeping the audit clean is more important than a CI Lighthouse gate. Run locally after builds; document results, do not enforce in CI.

| Route              | Performance | Accessibility | Best practices | LCP (ms) |   CLS | TTI (ms) |
| ------------------ | ----------: | ------------: | -------------: | -------: | ----: | -------: |
| `/` (home)         |         100 |           100 |            100 |      567 | 0.001 |      567 |
| `/coin/DEMO14USDT` |         100 |           100 |            100 |      567 | 0.000 |      567 |

Correction: the detail route originally scored Performance 78 with CLS 0.571 from client hydration inserting all dynamic content after the server rendered only the page header. Fixed by adding server-rendered skeleton placeholders in `/coin/[symbol]/page.tsx` that reserve space for the market detail, feed health, alert panel and demo controls using `animate-pulse` and `aria-hidden`. Both routes now meet all pre-declared hypotheses: Performance ≥ 90, Accessibility ≥ 95, LCP ≤ 2500 ms, CLS ≤ 0.1. These are simulated throttling results on loopback, not field measurements.

**In one sentence:** Server-side skeletons eliminated the layout shift; both routes score 100 on all Lighthouse categories.

**Storybook in CI.** Added `pnpm storybook:build` to GitHub Actions. The 11 PriceCard stories cover all visual states and already build without errors. Keep the step as long as the build passes without additional maintenance.

**RTL/MSW decision.** Not introduced. The 45 E2E tests already cover HTTP interception (delayed klines, 429 recovery), WebSocket simulation, alert creation/editing/removal, keyboard navigation and axe scans across all routes. RTL would test jsdom behavior rather than real browser rendering; MSW would duplicate the existing `page.route` and `page.routeWebSocket` interceptions. Reconsider if a client-side boundary needs isolated unit testing that E2E cannot reach efficiently.

**In one sentence:** Prefer real browser tests over simulated DOM unless a specific integration boundary requires isolation.

### Milestone 8 evidence · 2026-12-18 (UTC-03:00)

Uncommitted worktree `655946d0cb9805f7cb7ad734423272446be9ebdaf2873ead7c2b4668a2b80c21` excluding README (E3 method). Local gates **passed**: frozen install, strict typecheck, Biome, 85 Vitest tests, Next and Storybook builds, audit clean exit 0. `pnpm e2e --reporter=list`: 45 passed in 1.3 min across Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2. Lighthouse 12.6.0 via `pnpm dlx` exit 0: both routes 100/100/100 with CLS ≤ 0.001. New axe test scans four states without violations. Correction: no retained evidence of a Narrator run; manual screen-reader verification remains pending. Remote CI **unverified** for this tree; the previous commit CI [passed for 44309a3](https://github.com/lucaasmgva/pulse/actions/runs/50054888551). Deployment, live probes and WebKit theme persistence remain pending.

## Decisions: milestone 7 - Alerts and preferences

```text
Native form -> validated rule -> shared market evaluator <- accepted miniTicker c
                                   | before message publication
                                   +-> versioned preferences and trigger record
                                   +-> panel / polite announcement / live-only delivery
```

**Try threshold-cross-and-return.** Start with no DEMO1 alerts, Calm seed 42. In Price alerts choose **Prepare 99**, then **Create alert** (DEMO1USDT, at or above 100 USDT). Optionally open DEMO14 and select 5m. Choose **Run crossing**. One synthetic message delivers 99 → 101 → 99. The first 99 arms a pending rule. Expect 3/3 accepted, one trigger at 101 and a final market price of 99. The scenario affects all DEMO1 rules and holds its simulated price at 99 until a seed/profile restart or reload. Rearm explicitly to repeat. The UTC timestamp is simulated event time, not the wall clock.

**One evaluator across routes.** Evaluate unrounded positive decimals in native units (above includes equality, below includes equality). Pending needs a fresh baseline; beyond must return outside before arming. Editing or rearming starts a new cycle with the latest trustworthy logical price, not a rendered quote. A gap resets untriggered references. A silent market, candle, REST correction or route change never supplies a crossing. Keep the 50-rule cap including triggered records, one trigger per rule, and a single announcement for each batch of new hits. No continuous tick announcements. Reconsider indexing only if measured evaluation cost warrants it.

**In one sentence:** The screen can finish at 99 without missing an observed crossing at 101.

**Storage and delivery.** Zustand persist v1 separates demo and live keys from watchlist and market state. Restore after mount, validate the catalog, mode, IDs, quote, decimals and recorded trigger with Zod; discard invalid sets with a warning. Storage failures fall back to memory. Save configuration and terminal records rather than prices or transient sides. Restore triggered records silently and all other rules as pending. Burst-only pairs retain configuration without coverage in Calm. No cross-tab coordination or guaranteed background monitoring; missed crossings cannot be reconstructed.

The demo never requests permission or sends OS notifications. Only the intercepted adapter exercises the live delivery path: explicit button, secure visible page, supported API and current grant. Browser tests substitute the API and loopback socket. Real delivery and live access are not verified. Use native controls and existing Zod 4.6.7 / Zustand 5.1.0; no new dependencies. USD/BRL deferred until a current verified conversion source exists. Never convert alert thresholds for evaluation.

**In one sentence:** Remember the user's configuration and observed triggers, not a stale market reference or a permission grant.

### Milestone 7 evidence · 2026-12-17 (UTC-03:00)

Uncommitted worktree `007c5974c1db75c8b14267647289bfc9062c17b11ec134f4fef0fa786d40d669` including local milestone 6, excluding README (E3 method). Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Local gates **passed**: frozen install, strict typecheck, Biome warnings as errors, 85 Vitest tests, Next and Storybook builds. Audit clean, exit 0. Correction: distinct React keys for the screener and alert panel prevent duplicate controls on navigation. Keyboard tests use accessible names for the new selects. Final `pnpm e2e --reporter=list`: 42 passed in 1.2 min across Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2, including axe scans, navigation outside favorites, edit, removal, restore, rearm, profile changes and mocked permission/delivery. No Binance traffic required.

Independent Chrome 158.0.8127.108 smoke on loopback: one keyboard sequence at each of 360x900 and 1280x900, Calm seed 42, trigger, themes, reload without a second announcement, removal and focus. Reviewed light and dark captures. Not a screen-reader or real OS delivery test. Remote CI **unverified** for this tree. Deployment, live probes and WebKit theme persistence remain pending.

## Decisions: milestone 6 - Pair detail and local demo

```text
Root layout -> server snapshot -> shared demo session -> canonical miniTicker prices
                                     |                    -> alert evaluator (tests)
                                     +-> seed, elapsed time, continuity and controls
Pair URL -> catalog check -> server heading, metadata and OG image
         -> Query /api/klines (closed) + normalized simulated klines (active)
         -> bounded merge -> text summary and optional Recharts line
```

**Ownership.** A page-owned session would restart the evaluator on navigation. Keep one session in the shared layout, with the same message publication and symbol selectors across client transitions. Reload, profile and seed changes start a new simulation. `/coin/DEMO14USDT` works directly. For DEMO31 through DEMO300 choose Burst for market-price coverage; a chart alone never proves price freshness. Demo candles are a separate deterministic synthetic series, not an aggregation of the miniTicker replay. Both start from the same base and may diverge. Only observed eligible miniTickers can cross thresholds. The test interleaves 1m and 5m chart traffic and history at 101 with 99, 99, 101 and compares trigger identity with a no-chart replay. No notification UI.

**In one sentence:** Changing charts must not change the price reference or restart the market session.

**History.** `GET /api/klines?symbol=DEMO14USDT&interval=1m&seed=42&cursor=0&limit=120` accepts exactly those keys once. Demo symbols only, interval 1m or 5m, unsigned 32-bit seed, cursor 0–1000000 in intervals since 2026-01-01 UTC, limit 1–120. The local server fixture returns only finalized rows before the cursor, no upstream URL or public API. Responses use no-store. Query owns active history by source, symbol, interval, seed, generation and cursor; 30 s stale time, discard inactive queries, consume cancellation signals, 2.5 s timeout, explicit retry. No second history cache or duplicate SSR history fetch. The client validates identity, size, OHLC ranges and time bounds. Simulated observations every two seconds update a two-slot transition buffer. Merge by market, interval and UTC opening, retain at most 120 rows, never reopen a finalized bar or bridge a detected gap. The demo clock orders revisions, not unrelated exchange clocks. Four seconds without an observation is a demo warning, not live calibration. The chart shows closes, not an OHLC candlestick plot; the text includes trend, time window, native quote and latest OHLC.

**In one sentence:** Late history can supply missing closed bars without replacing the current candle.

**Dependencies and security.** Pinned `@tanstack/react-query` 5.90.21, `recharts` 3.8.0 and peer `react-is` 19.3.1. Reviewed lock changes including Query Core, D3, Redux internals of Recharts and React peers. Zustand remains the application store. Reviewed [Query cancellation](https://tanstack.com/query/v5/docs/framework/react/guides/query-cancellation), [Recharts Line](https://github.com/recharts/recharts/blob/v3.8.0/src/cartesian/Line.tsx) and [Next CSP](https://nextjs.org/docs/app/guides/content-security-policy). Dynamic HTML uses a per-request script nonce; production demo connections are same-origin. Inline styles remain allowed for dynamic geometry. Test socket access is restricted to the loopback test configuration. Correction: Firefox exposed a blocked Zod dynamic-code probe. Use jitless validation rather than enabling script eval. WebKit required explicit zero tab indices for links. Vitest uses relative handler imports; browser tests cover the real client, deferred HTTP and 429 recovery, so no extra RTL/MSW suite.

**In one sentence:** Keep the demo local and the script policy strict, testing real browser behavior instead of filtering errors.

### E1 review and E4 - when to load the chart

Keep `message`. The three-policy equivalence replay still passes with the current validator. The previous proxy and Burst measurements below remain historical, not new timings after disabling JIT. E4 changes chart loading, not publication. No reproducible new evidence for switching to frame, a Worker or another chart library. Revisit after profiling the first open and if the expected feed changes.

Run `pnpm test`, then `node bench/chart.mjs` with the headed tab visible. Archive the printed JSONL before rebuilding. [20 raw trials](bench/e4-2026-12-16.jsonl). Windows, Core i7-1355U, 15.68 GiB RAM, 1920x1080 at 60 Hz, Chromium 160.0.8195.19 at 1280x800, Node 26.14.0, pnpm 12.26.0. Isolated Next 16.5.2 production webpack build `0y3y3hE8EVRHSs1blM9Bk`, worktree `7b7df521a6c3ee460cc41de094dcf0d24893552eecffe54ebff4898881ccca4b` before the JSONL, using the E3 hash method. Five alternating runs per variant and profile with fresh browser contexts. Same DEMO14USDT detail, 1m, seed 42. Immediate requests the same chart module at client startup; both render on the same action. No benchmark switch ships in the application.

Initial and total are sums of decoded JS resource body bytes before and just after opening, not wire size or the normal Turbopack bundle. Ready is navigation start to observing 120 candles, including automation wait, always before selecting Burst. Open is click to chart path detection, not paint. After 2.2 s warmup and forced GC, toggle between 24 and 120 candles 12 times at 500 ms spacing. Interaction ends at the first sampled frame with updated summary and changed path. Nearest-rank p95 of 12 is the maximum. Visible intervals are rAF proxies, not field INP. Calm: 30 symbols at 5 items/s, 30–32 accepted per sampled health delta. Burst: 300 symbols, ten 100-item packets spaced 5 ms every 2 s, 3000 accepted per trial. Windows 6.002–6.525 s, including one longer Calm run; counts are not independent delivery measurements. Median [min–max]:

| Scenario / metric                 |           Immediate |           On demand |
| --------------------------------- | ------------------: | ------------------: |
| Both / initial JS bytes, constant |             1399439 |             1054493 |
| Both / total JS bytes, constant   |             1399439 |             1399439 |
| Calm / ready ms                   | 276.4 [226.7–515.6] | 274.6 [222.0–294.4] |
| Calm / open ms                    | 194.7 [147.4–214.5] | 204.5 [161.6–242.3] |
| Calm / interaction p95 ms         |    18.7 [17.2–23.6] |    17.8 [16.8–21.2] |
| Calm / frame p95 ms               |    17.8 [17.7–19.0] |    17.7 [17.5–19.1] |
| Calm / heap delta KiB             | 703.9 [699.3–780.5] | 691.0 [625.7–704.1] |
| Burst / ready before switch ms    | 260.7 [255.9–301.5] | 265.7 [238.4–322.9] |
| Burst / open ms                   | 234.9 [202.8–250.8] | 228.0 [209.1–250.1] |
| Burst / interaction p95 ms        |    19.3 [17.4–33.2] |    18.8 [18.3–25.4] |
| Burst / frame p95 ms              |    17.6 [17.5–31.1] |    17.6 [17.5–20.7] |
| Burst / heap delta KiB            | 692.5 [682.5–717.3] | 697.9 [692.9–867.2] |

**Keep on demand.** It defers 344946 bytes (24.6%) without reducing the eventual total. Window changes met 200 ms and lazy frame p95 stayed under 25 ms at 60 Hz. First open missed 200 ms in all Burst runs, including immediate loading. One immediate run missed the frame target. Separate module evaluation, first layout and rendering before attributing cost. Do not infer that preloading or a different chart library solves it.

**Memory pending.** Additional visible Burst diagnostics on the normal Turbopack build (`pnpm start` on loopback, same Chromium and viewport, seed 42, 1m chart visible, no toggles). Sample CDP `Runtime.getHeapUsage.usedSize` after `HeapProfiler.collectGarbage`. One run with 15 s warmup, seven samples 12 s apart: 9810540 to 10615020 bytes. Another with 90 s warmup, seven samples 25 s apart: 10762844, 10913088, 10973668, 11075080, 11115408, 11142840, 11214732 bytes. Accepted counter 46000 to 121000. One document, 371 nodes, 1073 listeners and 120 bars throughout the second sample. Heap still rose; neither a plateau nor a leak is established. Compare retained objects with and without the chart before closing the memory hypothesis.

**In one sentence:** Defer chart code for readers who only need the summary, but report first-open cost separately from interaction after warmup.

### E4 follow-up: first open and retention

**Correction:** the first-open miss above describes the original `next/dynamic` implementation. Keep Recharts and request its module directly on the button action. No hover, focus or route preload. The button retains focus while loading and offers retry on failure; closing unmounts the plot. The module can stay cached. Revisit if cold opens exceed the original 200 ms target on representative hardware.

Run `pnpm build` and `node bench/chart-probe.mjs` on the normal Turbopack build, not the webpack comparison above. Same hardware, browser, viewport, seed, market and profiles as E4. Fresh browser contexts, alternating profile order, five trials per profile per version, old build first. [Before](bench/open-before-2026-12-16.jsonl) `HZoZ8PlSvc0rmpM0gLas_` and [after](bench/open-after-2026-12-16.jsonl) `yzINmE_BKlfksLI2LOTk4`. Wait 500 ms after history readiness, click, close, wait 500 ms and reopen. Times from scripted click in ms, median [range]. Resource Timing measures the last new JS response; a MutationObserver records the figure and SVG path with data. The next sampled frame is not paint or INP.

| Metric                         |              Before |            After |
| ------------------------------ | ------------------: | ---------------: |
| Calm / first frame with curve  | 225.8 [213.0–256.5] | 64.9 [62.8–80.0] |
| Burst / JS response end        |    25.7 [22.5–36.4] | 17.5 [17.0–20.1] |
| Burst / figure mounted         | 210.5 [166.9–228.2] | 33.3 [30.3–36.2] |
| Burst / curve inserted         | 245.3 [205.8–261.7] | 67.3 [64.1–68.6] |
| Burst / first frame with curve | 246.7 [206.3–262.3] | 67.9 [64.6–69.0] |
| Burst / reopen                 |    17.1 [14.0–27.4] | 14.2 [13.2–15.9] |

**In one sentence:** Most of the observed improvement occurred between fetching the code and mounting the figure, not in the network transfer or drawing the line. The experiment does not separately identify module evaluation and React scheduling. Cold JS remained comparable (331789 vs 331754 decoded bytes). Local loopback timing does not predict a hosted cold load.

**E4 recheck.** [Repeat of the original protocol](bench/e4-recheck-2026-12-16.jsonl), `node bench/chart.mjs`, webpack build `3UL6Yok-vUJcW-DJ_GObz`, same machine, browser, seed and 20 alternating trials, 6.001–6.015 s measurement windows. Calm accepted 30 items and Burst 3000 per window. Immediate / on-demand initial JS: 1396050 / 1051104 decoded bytes, 1396050 after opening either way. Comparing medians [range] in ms:

| Metric                  |        Immediate |        On demand |
| ----------------------- | ---------------: | ---------------: |
| Calm / first open       | 38.0 [35.5–42.2] | 65.2 [60.2–74.6] |
| Burst / first open      | 35.2 [33.5–37.5] | 71.3 [60.0–86.6] |
| Burst / interaction p95 | 18.8 [16.6–26.4] | 19.5 [17.0–28.5] |
| Burst / frame p95       | 17.7 [17.6–17.8] | 17.6 [17.5–17.7] |

**Retention review.** [Controlled runs](bench/memory-2026-12-16.jsonl), `node bench/chart-probe.mjs --memory`, Turbopack `yzINmE_BKlfksLI2LOTk4`. Same local setup as the opening probe, Burst seed 42, 300 pairs, DEMO14USDT 1m, five rotating rounds per condition. Discard 20 s, then seven forced-GC readings over 60.185–60.251 s, 30000 accepted per window. An initial run stopped on a mount-state mismatch, cause unknown. The recorded rerun checks figure, curve and button together. Median heap growth in bytes [range]: closed 329712 [320352–384016], open 413276 [379848–937752], 30 cycles 1440716 [1423908–1466028]. Growth slowed: median second-half deltas 76696, 156584 and 202320 respectively. First-round snapshot comparisons showed the largest shallow-byte increase in V8 code in all three conditions, not proof of a particular retaining path. One open trial ended with two extra nodes and 145 extra listeners. All cycling trials ended with unchanged node and listener counts. An exploratory 100-cycle locator run increased CDP node counts while in-page clicks did not; the input method matters.

**Correction to memory pending:** [Short confirmation](bench/quick-2026-12-16.jsonl), `pnpm build` then `node bench/chart-probe.mjs --quick`, Turbopack `LCXFJY8yopyRVFxctMutq`, same setup. Five fresh Burst contexts, ten warmup cycles each, four blocks of 25 in-page open/close actions, 3000 accepted per measured session. All 25 post-GC readings had 120 candles, no mounted plot, 277 nodes and 914 listeners. Weak references detected only the latest detached figure each time; one was still reachable at the check 800 ms after returning to the dashboard. Median heap increase was 711036 bytes [704664–721088]. The probe also retains weak-reference wrappers. No per-cycle accumulation of figures was observed; a heap plateau and absence of leaks are **not** established.

**In one sentence:** Keep Recharts on demand: the opening and frame targets now pass and there is no demonstrated chart-specific leak or proven replacement advantage. Reopen if retained plot counts scale with cycles, listener growth repeats after unmount, or a longer controlled comparison isolates sustained chart-specific growth.

### First delivery checklist · 2026-12-16 (UTC-03:00)

- **Verified locally:** demo dashboard, screener, detail, metadata/OG, local history, delayed snapshot, silent pair, interval changes, stale responses, reconnect and alert isolation. No Binance dependency or offline guarantee. Previous milestone CI [passed for 7e2891e](https://github.com/lucaasmgva/pulse/actions/runs/49940289880), superseding its earlier unverified status.
- **Local gates passed:** uncommitted tree `7837c8202a51e8dc97e03b4ac7e6cb9b7114db3ac7c9ba3b57caeda55f3dd7fa` including E4 results, excluding README. Frozen install, strict types, Biome, 81 Vitest tests, production Next and Storybook builds, `pnpm e2e --reporter=list` (33 passed, 50.4 s across Chromium, Firefox and WebKit). Audit clean, exit 0. **Remote CI unverified** for this worktree.
- **Verified in sampled states:** CSP, axe, keyboard and focus. Independent Chrome 158.0.8127.108 smoke at 360x800 and 1280x800 on `/` and `/coin/DEMO14USDT`, one sequence each, Calm seed 42, system preference, theme controls, cookies, server markup, reload and overflow. Reviewed light and dark captures. Not a screen-reader audit. WebKit theme persistence remains pending.
- **Local demo accepted with the measurement limits above.** E1–E4 documented. Final worktree `efe41031ea4ff144abc41941eb806b6bfeb1a5093d6bdf3f8ce46d30fe9cea01` (E3 hash method). Frozen install, typecheck, lint, 81 Vitest tests, Next and Storybook builds, 33 Playwright/axe cases (56.5 s) passed. Audit clean, exit 0. Chrome 158.0.8127.108 scripted walkthrough at 1280 and 360 px plus 27 E1, evaluator and market tests took 4.94 s combined excluding server and browser startup; this verifies the sequence, not a timed human presentation. Remote CI **unverified** for this uncommitted work. **Deployment pending separate approval:** confirm public origin for absolute OG links, hosted CSP and runtime compatibility before publishing. Live access, terms and calibration remain unverified.

**Three-minute walkthrough plan:** 0:00–0:40 cards, watchlist and Feed Health; disconnect and reconnect. 0:40–1:10 select Burst, search and sort without moving rows. 1:10–2:00 open a pair, show the chart, change interval and window. 2:00–2:30 compare E1 trigger identity and publication counts. 2:30–3:00 run `pnpm exec vitest run src/features/alerts/engine.test.ts src/features/feed/market.test.ts` to show the crossing and navigation tests.

## Decisions: milestone 5 - Market screener

```text
Active demo catalog + explicit ranking snapshot -> deferred search -> Table -> Virtual
Shared message store + sampled arrival age ------------------------> mounted rows
Native history <-> q, move, sort, dir (not prices, seed or demo profile)
```

**Stable rankings.** After hydration use the active session catalog, not just the six watchlist keys or the changing ticker subset. Retain one arrival stamp per pair, not a chart per row. The 200 ms health sampler supplies local ages; snapshot freshness is uncertain, gaps mark old values stale and an isolated quiet pair is not a socket failure. Prices and signed 24h changes update independently of ranking. No volume comparison or cross-currency conversion; the demo is USDT only. Revisit price sorting before adding heterogeneous quotes.

Use `/?q=demo2&sort=price&dir=desc` or `?move=up` (also `down`). The first search edit pushes history; subsequent edits replace it until blur. Invalid or duplicate settings revert to defaults. Reload and history navigation restore criteria against current data, not past prices. Movement membership and order are captured on activation, history restoration, sort, movement selection or **Refresh rankings**, not every tick. Search only narrows this set. A gainer may now show a loss. On a column button press Enter to sort or use arrows up/down, Page Up/Down and Home/End to scroll. Stable symbol keys, sticky controls and logical row indices avoid focusing recycled cells. Horizontal scrolling exposes all columns on narrow screens.

**In one sentence:** The catalog determines which pairs exist; the feed changes their values, not their position under the reader.

**Rendering.** Pinned `@tanstack/react-table` 8.21.3 and `@tanstack/react-virtual` 3.13.12. Lockfile adds only these and their matching core packages. Reviewed the [Table v8 guide](https://tanstack.com/table/v8/docs/guide/virtualization), [Virtual v3 API](https://tanstack.com/virtual/v3/docs/api/virtualizer), [deferred rendering](https://react.dev/reference/react/useDeferredValue) and [Next history integration](https://nextjs.org/docs/app/getting-started/linking-and-navigating). Keep compiler memoization off locally for the two mutable table/virtualizer consumers. Row height is estimated at 48 px with four overscan rows; revisit for wrapping content. No Worker or alternative scheduler: filtering, ranking capture and sorting still depend on catalog size.

### E3 - conventional vs virtual table

Run `node bench/screener.mjs` after tests. Keep the Chromium window visible. Archive the printed JSONL before rebuilding. A separate Next 16.5.2 production webpack copy instruments both variants of the dashboard; it does not ship a baseline toggle. Windows, i7-1355U, 15.68 GiB, 1920x1080 at 60 Hz, 1280x800 headed Chromium 160.0.8195.19, Node 26.14.0, pnpm 12.26.0. Build `xC6xwrPTlXlks3hWVyfSi`, local SHA-256 `ba3912931441fe0d98c6c1579282e70245f803a47614b5355a972cabf614fbfb` (sorted tracked and nonignored untracked paths excluding README before adding results, path + NUL + bytes). [Raw trials](bench/e3-2026-12-16.jsonl).

Seed 42, message policy. Five alternating pairs of trials per profile, fresh navigation, 2.3 s warmup discarded, 4.200-4.226 s visible windows. Calm: 30 keys, one item every 200 ms, 21-22 accepted. Burst: 300 keys, ten 100-item messages 5 ms apart every 2 s, 2,000 accepted each run. Counts are differences in the sampled health display, not independent delivery timestamps; scheduling and sample boundaries vary. Each trial repeats search `demo2`, clear, price descending, bottom, top, pair ascending three times. Interaction is dispatch to first rAF observing the target DOM state, not paint or field INP. Nearest-rank p95 of 18 actions is the maximum. Table descendants sampled before interaction; selector marks count open/close reads, not unique subscriptions. Model time includes row construction and sorting; filter time excludes capture. Instrumentation overhead (especially marks on the full table) is not isolated. Zeros may reflect timer resolution.

| Scenario / metric             | Full median [range] | Virtual median [range] |
| ----------------------------- | ------------------: | ---------------------: |
| Calm / DOM elements           |       163 [163-163] |            76 [76-104] |
| Calm / selector reads         |    2371 [2283-2397] |       1568 [1563-1650] |
| Calm / filter ms/run          |         0.3 [0-0.8] |            0.2 [0-0.4] |
| Calm / model ms/run           |       3.7 [2.9-4.1] |          2.5 [2.2-3.3] |
| Calm / interaction p95 ms     |    19.1 [17.3-20.2] |      22.9 [21.9-134.4] |
| Calm / frame interval p95 ms  |    18.9 [17.6-20.2] |       19.0 [18.6-19.8] |
| Burst / DOM elements          |    1513 [1513-1513] |             76 [76-76] |
| Burst / selector reads        | 24132 [23752-24811] |       1592 [1589-1592] |
| Burst / filter ms/run         |       0.4 [0.2-0.5] |          0.4 [0.1-0.8] |
| Burst / model ms/run          |     12.2 [9.8-13.9] |       13.0 [11.0-14.6] |
| Burst / interaction p95 ms    |   88.1 [34.3-101.1] |       22.2 [21.4-26.5] |
| Burst / frame interval p95 ms |    22.3 [20.1-32.1] |       18.4 [17.9-19.6] |

**Keep virtualization.** Burst reduced median table descendants by 95% (target at least 70%). Virtual trials stayed within the predeclared 200 ms interaction and 25 ms frame p95 hypotheses. Full Burst missed the latter once. Calm interaction worsened, including a 134.4 ms outlier; no cause established. Recheck small catalogs if this recurs. Retain those budgets for visible chart testing at 60 Hz, recalibrate for display variation and check sustained heap growth after warmup separately. These short runs do not measure heap, chart cost or field responsiveness.

**In one sentence:** Virtualization reduced mounted work under bursts but did not make sorting constant-time or every interaction faster.

### Milestone 5 evidence, 2026-12-16 (UTC-03:00)

Uncommitted tree `9201b1a77d6a3ec0d9f40bf8688f918915ce61ee1e0b3f4b5d9aa6edd59d390d` including E3 results, same hash method as above. Local status: **failed** (independent Chrome smoke). Remote CI: **unverified**. Removed the temporary Next release-age exceptions after the cutoff. Frozen install, strict typecheck, Biome, 75 Vitest tests, production Turbopack build and Storybook build passed. Audit clean, exit 0. Correction: the first WebKit search assertion matched the previous rows before deferred rendering. Wait for exactly one result before checking identity. Final `pnpm e2e --reporter=list`: 24 passed across Chromium, Firefox and WebKit in 34.3 s, including axe scans, keyboard scrolling, focus, history and responsive checks. This is not a full accessibility audit.

Independent smoke: two script syntax failures before launch (encoding, then quoting). Chrome 158.0.8127.108 at 360 px then passed theme, cookie, server markup, overflow and reload assertions but logged a resource HTTP 404. URL and cause unknown. Stopped before the independent 1280 px run. Capture failed request URLs before remediation and repeat both widths after approval. Public probes, live validation and WebKit theme persistence remain pending.

**Correction — milestone 5 local acceptance: passed.** Chrome network logs identified the failed request as the implicit `/favicon.ico` lookup with no declared icon. The app now declares a local SVG through the App Router instead of suppressing resource errors. The keyboard test verifies the icon URL, HTTP 200 and SVG media type. Independent Chrome 158.0.8127.108 smoke against `pnpm start` on loopback (production, Calm seed 42, one fresh browser per width, 360x800 and 1280x800) passed: icon HTTP 200 before and after reload, system colors, keyboard focus, selected markers, cookies, server markup and no page overflow, console errors or HTTP errors observed.

Final uncommitted tree `ed940907640806c2a4e05b0e9833251236bccfcc47e3d74b001d1a9596a29cc8` (same method, excluding README). Frozen install, typecheck, Biome after formatting the E3 table, 75 Vitest tests, production Next and Storybook builds passed. `pnpm e2e --reporter=list` confirmed 24 passed across three browsers in 34.3 s, exit 0. Audit clean, exit 0. Remote CI: **unverified**. E3 measurements above refer to the earlier measured tree.

## Decisions: milestone 4 - Hybrid dashboard

```text
Server REST fixtures -> validated catalog + serializable snapshot -> initial HTML
Activation -> bounded aggregate read -> per-key revision guard -> market store
Shared feed -> accepted miniTickers -> alerts + session observations -> cards
Browser storage -> validated preferences after hydration -> watchlist filter
```

**Snapshot ownership.** The server renders the initial quotes and the first client render uses the same data, not a loading shell. One per-session market store owns subsequent display prices. The default REST reader uses local responses shaped like exchangeInfo and ticker/24hr. The fixed-host HTTP path was exercised with injected responses only. No live request or live cache/clock guarantee. The local no-store snapshot endpoint accepts only a single calm or burst profile. No client historical cache: six series of up to 60 observations, starting a new window after a gap. Reconsider history caching when fetching real history becomes necessary.

After activation the feed runs without waiting for the aggregate. One in-flight read, 2.5 s timeout, one 300 ms delayed retry for transient errors, no automatic retry on timeout or HTTP 418/429. Reject old requests, generations, incompatible sources, cached or unproven ages and duplicate keys. Without comparable clocks, an observed tick takes precedence, including ticks preceding a request. This can keep old quotes uncertain until a new valid tick. Snapshot corrections never evaluate alerts. The five transition cases use controlled fixtures; in the browser a delayed response corrected DEMO26 from 120 to 125 USDT while DEMO14 stayed at 114. This is synthetic, not exchange evidence.

**In one sentence:** Correct a silent pair without rolling back another pair or inventing a crossing.

**Watchlist.** Hydrate the separate versioned demo preferences store after mount. Persist only unique featured IDs, not market snapshots. Denied storage falls back to memory. Removing a filtered pair returns focus to the filter. Correction: axe caught a visible-label mismatch; the toggle now exposes its visible Watchlist text plus the pair. Revisit the six-key limit when the catalog UI expands.

**In one sentence:** A stored preference may change the view but cannot change the initial server quote or alert stream.

### E1 and E2 - protocol and recovery

Run `pnpm test` first, then `node bench/run.mjs --cards` with the Chromium tab visible. If interrupted before another app build, use `node bench/run.mjs --cards --resume=experiment-XXXXXX` with the actual directory printed at startup. A normal Next build can clear the temporary directory; archive the JSONL first. Each complete row is appended and flushed. The runner checks for duplicate trials, invalid counts, inconsistent outcomes and changed inputs. The page retains the progress label while each measured React root is recreated.

Windows, Core i7-1355U, 15.68 GiB RAM, 1920x1080 at 60 Hz, Chromium 160.0.8195.19 headed at 1280x800, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 isolated production webpack build with React profiling. Measured worktree `ecf055d84d03597e89e2f353bcd39e7b37e8b506f64253822eeb3624bfde6c73`, build ID `pU37ZO4qVk-zsN65G3RO_`. Seed 42, one alert, 300 symbols, six real PriceCards in a benchmark grid, not the full dashboard. Calm smoke: 10 accepted items per policy. Five alternating rounds per configuration, fresh 5 s warmup discarded, 30 s measurement (29.999-30.016 s). E1 uses granular row selectors throughout. E2 uses a separate set of runs with fixed message publication and either entire-store or row subscriptions. The app selects open and close fields.

Correction: the first process stopped after 42 trials for an undetermined reason. Its saved prefix was verified byte-for-byte. The last eight trials reused the original build in a new browser session with a once-per-second progress label outside the measured root. Idle rAF p50/p95/p99 over 120 intervals changed from 16.7/18.7/66.6 to 16.7/17.0/17.3 ms. Session, instrumentation and machine noise limit comparisons. First four complete rounds alone also favor keeping message (priority median cost 44.45 ms vs 46.20 ms for frame). [Raw results, including both calibrations](bench/cards-2026-12-16.jsonl).

All 50 unique trials matched trigger identities and six final prices within each scenario. No visibility interruptions, rejects, net no-ops or pending keys after draining. Every run reached all 300 keys. Synthetic proxy: 30 packets of 100 distinct keys at 1 s intervals, 3,000 accepted, 2,700 repeats. Burst: 15 groups of ten 100-item packets at 5 ms spacing every 2 s, 15,000 accepted, 14,700 repeats. Before drain only frame had pending keys (100 proxy, 100-300 burst). Only burst frame replaced candidates: median 5,076 of 15,000 [4,744-6,277]. These are simulated loads, not public feed samples.

### E1 - medians [min-max] across five trials

| Scenario        | Policy  | Msg/s | Accepted/s | Publ/s          | Retained n        | Receive to publish p50 / p95 (ms) | Selector ms/run  | Processing ms/run   |
| --------------- | ------- | ----- | ---------- | --------------- | ----------------- | --------------------------------- | ---------------- | ------------------- |
| synthetic proxy | item    | 1     | 100        | 99.99           | 3000              | 1.9 / 4.9 [3.8-5.8]               | 7.7 [6.8-11.5]   | 88.7 [84.6-133.9]   |
| synthetic proxy | message | 1     | 100        | 1               | 3000              | 1.3 / 2.3 [1.8-2.7]               | 0.3 [0.1-0.5]    | 48.3 [32.1-52.6]    |
| synthetic proxy | frame   | 1     | 100        | 1               | 3000              | 14.6 / 17.5 [16.8-23.9]           | 0.3 [0.1-0.5]    | 44.1 [36.7-49.3]    |
| burst           | item    | 5     | 500        | 499.98          | 15000             | 0.9 / 2.3 [2.2-3.6]               | 27.3 [19.9-73.2] | 240.6 [207-499.2]   |
| burst           | message | 5     | 500        | 5               | 15000             | 0.7 / 1.6 [1.2-4.9]               | 1.7 [0.7-11.5]   | 208 [106.7-257.4]   |
| burst           | frame   | 5     | 500        | 1.67 [1.53-1.8] | 9924 [8723-10256] | 7.1 / 16.7 [13.9-19.2]            | 0.5 [0.2-0.7]    | 125.7 [117.1-188.9] |

| E1 cards      | Renders/s per card (median / worst) | Commits/s | Frame p95 ms     | Interaction p95 ms |
| ------------- | ----------------------------------- | --------- | ---------------- | ------------------ |
| proxy item    | 0.32 / 0.37                         | 0.43      | 17.4 [17.2-18]   | 21.9 [18.9-36.1]   |
| proxy message | 0.32 / 0.37                         | 0.43      | 17.2 [17.1-17.5] | 21 [20.2-37.4]     |
| proxy frame   | 0.32 / 0.37                         | 0.43      | 17.3 [17.1-17.5] | 20.4 [19.5-33.3]   |
| burst item    | 1.48 / 1.53                         | 1.8       | 17.3 [17.1-18.3] | 35.4 [25.8-60]     |
| burst message | 1.45 / 1.53                         | 1.7       | 17.6 [17.1-19.6] | 45.8 [17.8-165.8]  |
| burst frame   | 1.05 / 1.10                         | 1.23      | 18.6 [17.1-19]   | 39.3 [19.9-175.8]  |

Rounded rates use elapsed seconds. Latencies use nearest ranks per run, last retained arrival to first store subscriber, not pixels. Processing covers timed ingestion and deferred flush work including synchronous selection. Selector timings also include React reads outside ingestion and have limited timer precision; do not add them to processing. Render counts are instrumented card-wrapper calls; commits are post-mount React Profiler callbacks for the grid. Interaction measures scheduled synthetic button toggle to the next rAF observing the changed attribute, 15 actions per run, not field INP. No uninstrumented overhead estimate.

**Keep message.** The priority proxy required at least 20% reproducible processing savings, no more than 20 ms extra p95 and no relevant regression. Frame saved 8.7% by median cost, cleared 20% in only one paired round and added 15.2 ms to median p95. Burst saved 39.6% by median cost but results varied widely, with higher median frame interval p95. Review at milestones 6 and 10.

**In one sentence:** Waiting for a frame did not reliably improve the priority workload and delayed published prices.

### E2 - fixed message policy, independent trials

| Scenario / subscription | Selector calls   | Selector ms   | Copied slots | Renders/s per card | Commits/s | Profiler render ms/run |
| ----------------------- | ---------------- | ------------- | ------------ | ------------------ | --------- | ---------------------- |
| proxy broad             | 540              | 0.1           | 4530         | 1                  | 1         | 12.6 [10.1-13.8]       |
| proxy granular          | 296              | 0.3 [0.2-0.9] | 4530         | 0.32               | 0.43      | 7.1 [4.6-10.1]         |
| burst broad             | 1656 [1572-2352] | 1.2 [1-2]     | 24346        | 2.1 [1.87-4.03]    | 2.1       | 38.7 [31.2-41.6]       |
| burst granular          | 1322 [1290-1442] | 0.7 [0.4-0.9] | 24346        | 1.17 [1.08-1.52]   | 1.43      | 29.5 [15.2-47.8]       |

**Keep granular selectors.** They reduced median render calls without changing copied slots. They did not improve every metric: burst median interaction p95 was 37.7 vs 29.6 ms broad, processing 188.9 vs 175.5 ms and one frame p95 reached 29.4 ms. Recheck under full dashboard load before claiming responsiveness gains.

**In one sentence:** Selecting the pair reduces unrelated work, but fewer renders alone do not prove a faster interface.

### Milestone 4 evidence, 2026-12-16 (UTC-03:00)

Final uncommitted tree `16eeda3db535ef89996723f509d56e60e34a2747f4e28e235bccb75720123822` using the milestone 1 method. Local frozen installation, typecheck, lint, 72 Vitest tests, production Next build, Storybook build, 18 Playwright/axe tests (three browsers, 31.2 s) and Chrome smoke at 360/1280 px passed. Audit clean, exit 0. Remote CI unverified. No new dependencies. Public probes, live data validation and WebKit theme persistence remain pending.

## Decisions: milestone 3 - PriceCard

```text
Accepted demo miniTicker -> bounded session samples -> SVG and text summary
                         -> message snapshot -> open/close selectors -> native quote and 24h change
```

**Window and freshness.** Follow the first accepted pair in the session. Keep up to 60 immutable observations, including repeat prices, rather than fetching histories or filling gaps. Horizontal spacing is by observation, not elapsed time. Fewer than two samples show an explicit empty chart. After interruption the old value remains identified; only a new observation of that pair starts the next window. The demo quiet threshold of 10 seconds is a display heuristic, independent of transport and global silence, not live calibration. A profile or seed change starts a new session.

The signed rolling change compares miniTicker close with open before display rounding. The simulator supplies a synthetic opening reference, not a measured day of trading. The session trend can differ from the 24h direction. Native units and en-US formatting are for display only; alert decimals are unchanged. Container queries adapt the card without viewport assumptions. The 420 ms glow is limited to once per second per card and disabled with reduced motion. Ticks are not live announcements. Keep `message`; measure render and subscription costs in milestone 4 rather than inferring them here.

**In one sentence:** A connected feed does not make a silent pair current, and a session sparkline is not a 24-hour history.

**Component review.** Run `pnpm storybook` and open localhost:6006, Market / PriceCard. Switch the toolbar theme and resize the preview. The 11 stories isolate rising, falling, flat, first observation, loading, empty, error, quiet, reconnecting, unavailable live and unknown freshness. Only demo fixtures supply chart values. The live preview is offline and empty. Use `pnpm storybook:build` locally; reconsider a dedicated CI build at milestone 8 if maintained. No page replicas or additional add-ons.

Storybook and its Next.js Vite integration are pinned at 11.0.6, Vite at 8.4.4 for tooling only. Next still builds with Turbopack. Telemetry is disabled. Reviewed the lockfile including platform binaries. The initial frozen install blocked esbuild 0.28.2 postinstall. Explicitly deny that script instead of allowing a fallback download; the platform package performed a local TS transform and the frozen install and builds passed. Recheck on other platforms. Storybook warns about automatic type extraction with TypeScript 7, chunk size and client directives in the preview bundle. Docgen is off; typed stories and the actual Next build are checked separately. No second compiler was installed.

**In one sentence:** Isolate visual states without changing the application bundler or requiring live data.

### Milestone 3 evidence, 2026-12-16 (UTC-03:00)

Uncommitted tree SHA-256 `2134950d1c65a29c836fb595c3f24a40ae8efd1125a5af42bd5cb333dca64c8f` using the milestone 1 method. Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Local frozen install, strict typecheck, Biome, 63 Vitest checks, build and Storybook build passed. `pnpm e2e --reporter=list`: 12 passed in 24.4 s, one full run with two workers across Chromium, Firefox and WebKit. Demo seed 42, Calm and Burst; no public feed. No axe violations reported in scanned states; not a complete accessibility audit. Independent Chrome 158 smoke passed at 360 and 1280 px including keyboard, contrast and theme checks. Audit clean, exit 0. Remote CI unverified. Public probes and WebKit theme persistence remain pending.

Correction: the first Storybook preview inherited the same light background twice. Applying the theme at the document root fixed it. Checked all 11 static stories in Chromium at dark 760 px and light 360 px, with distinct computed backgrounds and no horizontal overflow; reviewed screenshots. Correction: the reconnect test initially expected freshness after 200 ms. Seed 42 updates other symbols first; DEMO14 returns at 5,000 ms from session start. The test now verifies stale state during that interval and a single new sample on recovery.

## Decisions: checkpoint 2.6 - E1 engine only

**Keep `message` provisionally.** Before measuring, we required a reproducible 20% reduction in processing including selection on the priority synthetic proxy, at most 20 ms added p95 latency and no material regression. `frame` saved 8.7% comparing median costs (50.6 to 46.2 ms per 30 s); it met the cost threshold in only two of five paired rounds and cost more in three. Median p95 rose by 17.3 ms. Both published exactly 30 times. Under burst, `frame` cut median publications from 150 to 53 but saved only 4.6% of median processing time and added 11.9 ms to median p95. Fewer publications alone do not justify scheduling complexity. `item` is diagnostic only. Revisit with real cards at milestone 4, holding selector scope fixed.

**In one sentence:** A frame can merge repeated keys across packets, but waiting for it did not reliably pay for itself on the expected synthetic workload.

### Protocol and coverage

Run `pnpm test` before `node bench/run.mjs` from the project root with Playwright Chromium installed. Leave the headed tab visible. Copy the printed JSONL file before rebuilding the app. The launcher builds a separate Next 16.5.2 production project with bundled webpack, using the same engine, catalog, normalized input, one alert and close selector per key (one alert total, on DEMO1USDT). No comparison UI or alternative scheduler is enabled on the product route. Controlled Vitest replay compared ordered accepted items, indexed rejections, trigger identity, candle output, final alert state and snapshots after draining. The 99/101/99 crossing fired at 101 before the frame. Counters reconcile retained changes, substitutions and no-ops.

Windows, Core i7-1355U, 15.68 GiB RAM, 1920x1080 at 60 Hz, Chromium 160.0.8195.19 via Playwright 1.66.0, 1280x800 viewport, Node 26.14.0, pnpm 12.26.0. Seed 42. Smoke: 2 s per policy, calm, 30 symbols, ten messages and ten accepted items each. Five rounds per cell with rotating policy and alternating scenario order, separate 5 s warmup discarded before each 30 s collection. Actual windows 30.001-30.016 s, no observed visibility interruption. No public probe: these are synthetic results only.

Both scenarios use 300 keys and 100 distinct keys per packet, starting at a seeded offset. Proxy: one packet per second, 30 messages and 3,000 items per run. Burst: ten packets at 5 ms spacing every 2 s, 150 messages and 15,000 items. Every run reached all 300 keys and accepted all scheduled items, with 2,700 or 14,700 repeat observations respectively. No rejects, no net no-ops, no pending keys after drain. Before drain only `frame` had pending keys: 100 proxy and 100-231 burst. Only burst `frame` replaced candidates (median 4,864, range 4,356-5,499). Synthetic volume changes can make a row change even when close is unchanged.

### Results - medians of five runs [min-max]

Rates use actual elapsed seconds, rounded. Latency uses the same monotonic browser clock at packet arrival and first store subscriber, per changed key using the last retained arrival. Nearest-rank percentiles per run, not pooled. Omitted values have no latency sample. Cost includes parsing, validation, evaluation, copies, synchronous subscriptions, timed frame flushes and instrumentation, excluding generator and scheduler wait. Selector time is the nested subscriber block, not additive. Very short intervals are sensitive to clock resolution. Full per-run data: [JSONL](bench/e1-2026-12-16.jsonl).

| Scenario        | Policy  | Msg/s | Accepted/s | Publ/s           | Retained n         | Receive to publish p50 / p95 (ms) | Selector cost (ms/run) | Total cost (ms/run) |
| --------------- | ------- | ----- | ---------- | ---------------- | ------------------ | --------------------------------- | ---------------------- | ------------------- |
| synthetic proxy | item    | 1     | 99.97      | 99.97            | 3000               | 3.4 [2.3-4] / 7.7 [5-15.5]        | 95.1 [65.9-121.1]      | 182.2 [148.3-240.6] |
| synthetic proxy | message | 1     | 99.97      | 1                | 3000               | 1.1 [1-1.3] / 2.8 [2.6-5.9]       | 1.7 [1-1.9]            | 50.6 [42.4-69.7]    |
| synthetic proxy | frame   | 1     | 99.97      | 1                | 3000               | 2.1 [1.8-2.2] / 20.1 [4.6-20.7]   | 1 [0.7-1.6]            | 46.2 [37.5-51.8]    |
| burst           | item    | 5     | 499.90     | 499.90           | 15000              | 2 [1.9-2.3] / 5.2 [3.6-6.3]       | 314 [276.1-335.1]      | 592.2 [497.4-635.9] |
| burst           | message | 5     | 499.95     | 5                | 15000              | 0.8 [0.6-0.9] / 2.9 [2-4.6]       | 4.8 [4.2-6.5]          | 174.2 [136.1-186.8] |
| burst           | frame   | 5     | 499.86     | 1.77 [1.60-2.03] | 10136 [9501-10644] | 1.8 [1.3-2] / 14.8 [4.2-15.8]     | 2 [1.3-3]              | 166.2 [133.4-183.6] |

Copied array slots (root and page slice lengths, not bytes) in item/message/frame order: proxy 192150 / 4530 / 4530; burst 983390 / 24346 / 13052 [12145-14120]. Selector evaluations are derived from publications x 300 subscriptions excluding initialization: proxy 900000 / 9000 / 9000; burst 4500000 / 45000 / 15900 [14400-18300]. Same-thread generation varied: median burst interarrival per run ranged from 1.2 to 4.7 ms across policies despite identical packet counts. Do not infer network behavior or isolate a causal speedup from these noisy timings.

**Continuity and future chart budget.** Proxy message p99 arrival gaps ranged from 1009 to 1016.7 ms (only 29 gaps per run); burst message p99 ranged from 1960.2 to 1967.5 ms. A 50% margin rounded up to 100 ms suggests 1600 and 3000 ms respectively. The common 3000 ms experimental guard was not tuned after collection. No live or candle calibration. Idle calibration over 120 rAF intervals: p50/p95/p99 16.7/17.1/17.4 ms. Future visible chart hypotheses under calibrated burst: scripted interaction <=200 ms, rAF p95 <=25 ms at nominal 60 Hz and no persistent undue heap growth after warmup. Recheck display variation and repeated windows in milestones 5-6. Cards, renders, commits, chart interactions, heap and field INP: N/A here.

### Checkpoint 2.6 evidence, 2026-12-16 (UTC-03:00)

Measured uncommitted tree `7a6590264b14a3188feb9f342f97759af81ea452244b442731cf72e08fc9d8c4` (milestone 1 method before adding the JSONL). Final tree `9dc6073a820530f28c233be34b33bf789505c98155e9509a6a3d37af9bc6afc2` includes the results and a launcher-only packaging correction. Correction: Vitest discovered temporary copies once (116 executions, not 116 distinct tests). The launcher now omits test copies; verified packaging separately without remeasuring. No changes to measured engine or timing code.

Frozen install, typecheck, lint, 58 distinct Vitest tests, normal Turbopack production build, nine Playwright/axe scenarios and Chrome smoke at both widths passed. Audit clean, exit 0. Remote CI unverified; no commit or remote. Public probes and live calibration remain pending. No new dependencies.

## Decisions: checkpoint 2.5

```text
Local simulator -> market ingestion -> session counters + arrival age -> Feed health
Playwright only -> intercepted native socket -> live controller health -> same view
```

**Demo controls.** Calm and Burst replay 60-second sequences, starting with seed 42. Selecting another profile or the next seed restarts the session. Disconnect interrupts coverage; reconnect waits for a valid price. Simulate silence withholds messages without disconnecting. Send invalid data feeds malformed JSON through the normal parser. Accepted items and invalid messages are cumulative session counts, not rates, renders or publications. The last valid arrival is shown in UTC; age uses the local monotonic clock. The demo samples feed-wide health every 200 ms, using synthetic silence thresholds of 300 ms and 3,000 ms respectively. A busy tab can delay sampling. Revisit cadence with measured workloads rather than adding a separate monitoring stack.

**In one sentence:** The controls change the input to the market pipeline rather than setting a status label.

**Test isolation.** Rather than rely on public endpoints, the server requires both `PULSE_E2E=1` and a test header to select the WebSocket scenario. Do not set this flag on deployed servers. Playwright installs `routeWebSocket` before navigation, answers the subscription check, sends synthetic data and closes the socket. The real adapter uses a loopback dial target in this scenario; the mock responses live in the test, not the app. The default demo opens no socket. No REST fixture is needed yet. Revisit server fixtures when adding server-side market reads.

**In one sentence:** Separate tests demonstrate simulator recovery and socket reconnection without depending on exchange access.

### Checkpoint 2.5 evidence, 2026-12-16 (UTC-03:00)

Uncommitted tree SHA-256 `1ec0c90ae21730bfb244671e611cd73e8dd35e03e596b454cfadbdf4f222d380` (milestone 1 method below). Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build. Reviewed lockfile additions: `@playwright/test` 1.66.0, `@axe-core/playwright` 4.14.1, Playwright runtime/core and axe-core. Frozen install, typecheck, lint, 55 Vitest checks and build passed. Audit clean, exit 0. Workflow parsed locally; remote CI unverified. Public probes remain pending; the Next age exception is still within its window.

`pnpm e2e --reporter=list`: one run, two workers, nine passed in 17.4 seconds. Three scenarios each in Chromium 160, Firefox 162 and WebKit 27.2. Demo controls covered seed 42 to 43, both profiles and recovery. Intercepted transport used a fixed synthetic pair and two connections. Keyboard checks covered Tab order, focus, theme selection and system preference. No violations reported by axe in the disconnected, recovered socket, light and dark states. This is not a complete accessibility audit or a screen-reader test.

Reviewed desktop and mobile captures across both themes. WebKit showed the temporary-theme notice: the choice applied but may not survive reload. The independent Chrome smoke passed once per width (360 and 1280 px), tabbing past the six demo buttons before checking theme focus, contrast, cookies and reload. A local HTTP check with the test header but without the server flag returned the demo.

## Decisions: checkpoint 2.4

```text
Client effect -> one controller -> combined WebSocket per generation
  price subscription confirmation -> activation signal (no REST yet)
  price messages -> common market pipeline -> alerts before publication
  selected 1m candle -> validated candle callback, independent clock
```

**Ownership and activation.** Keep one stable controller per browser app, not per chart. `useLiveFeed` starts it after mount and stops it during cleanup. Deferred startup cancels the first Strict Mode setup. Dispose the old controller before replacing a source. The combined market-only URL requests `!miniTicker@arr` once. Opening the socket does not prove coverage: a matching `LIST_SUBSCRIPTIONS` response confirms prices for the generation. Valid prices can be processed before that signal. Chart changes serialize unsubscribe/subscribe acknowledgments, keeping only the latest desired pair. One command at a time, at least 400 ms apart. No protocol ping in JS. Review against the official Binance Spot WebSocket Streams contract when probing. REST reconciliation belongs to milestone 4.

**In one sentence:** Changing the chart must not change the price stream used by alerts.

**Recovery.** Rather than retry immediately, use equal jitter over the upper half of an exponential window starting at 2 s and capped at 30 s. Reset after 30 s of confirmed subscription. Connection and command timeouts are 10 s and 5 s. Rotate at 23 h 55 min; handle combined serverShutdown and close/error. Detach callbacks and clear timers before retrying. Reject late socket events. Freeze stops transport; resume opens a new generation. A gap preserves displayed prices as stale and resets untriggered alert references. The first trustworthy price restores the side without firing.

**In one sentence:** A new connection cannot prove what happened during a gap.

**Freshness.** Separate transport, last message, channel traffic, accepted price time and per-key freshness. Origin age requires a caller-supplied estimate including clock uncertainty. Without it, valid traffic may be observed but values stay unknown and are not eligible for alerts. Candle traffic cannot restore price coverage. Only the current candle is tracked for ordering; historical reconciliation is deferred. Revisit after authorized probes, not from socket-open time.

**In one sentence:** A working connection and a current price are different claims.

### Checkpoint 2.4 evidence, 2026-12-16 (UTC-03:00)

Uncommitted tree SHA-256 `ed644de84f5a9731d378c8afca867763f81dde8bcd0174830b32189e7f7f4cc6` using the milestone 1 method. Windows, Node 26.14.0, pnpm 12.26.0. Frozen install, typecheck, lint, `pnpm test` (55 passed, nine transport cases), Next 16.5.2 production build and Chrome smoke passed, one sequence per width. Audit clean, exit 0. Remote CI unverified. No new dependencies. Temporary Next exception still within its window.

Strict Mode: one isolated local Chrome 158.0.8127.108 headless run using React/DOM 19.3.1 development builds, the hook and transport with an injected fake socket. Mount under StrictMode, wait one virtual second and unmount: two setups, two cleanups, one dial, one close. Not a live connection or dashboard E2E.

Synthetic cadence: `node --input-type=module -`, import `createDemo`, run each profile once (seed 42, generation 1, 60,000 virtual ms), advance the clock by each requested wait, sort adjacent message intervals and take nearest ranks. 299 gaps per profile. Median/p95/p99 in ms: calm 200/200/200, burst 5/1955/1955. Proposed demo G with 50% margin over p99 rounded up to 100 ms: 300 ms calm, 3000 ms burst. These are scheduled times, not measured browser latency. The transport tests use independent fixed boundary fixtures: price age/G 800/1500 ms, candle age/G 1800/2400 ms. No demo candle cadence sample. Recheck in 2.6.

**Pending:** no authorization for public probes in the browser or deployment region. Live reachability, clock offset, latency, packet size, control responses and live thresholds remain unverified. No dashboard REST reads or live publication.

## Decisions: checkpoint 2.3

```text
Message -> normalize -> eligibility -> ordered price observations -> alert records
                                           | latest logical quote per active pair
                                           v
                              private pending values per selected pair
                                           | visible + net change
                                           v
                              Zustand snapshot -> symbol / field selectors
```

**Publication.** A market instance owns one source and generation. Only accepted fresh miniTickers enter this price projection. Evaluate every eligible item before replacing pending values. Compare the final prices and volumes with the previous snapshot, not with intermediate quotes. Publish at most once per changed message. Alert edits use logical prices even when publication is suspended. Active alerts keep their pairs covered outside the visual selection. Per-item and frame policies are deferred until the controlled comparison in 2.6.

**In one sentence:** A round trip can trigger an alert without changing a single displayed value.

**Snapshots.** Zustand 5.1.0 vanilla `createStore` and `subscribeWithSelector` provide per-instance reads and subscriptions. Instead of copying a full catalog or mutating a public Map, freeze rows, pages of 64 slots and the root. A single changed row copies at most one page plus a root of at most 157 page references for the 10,000-entry catalog cap. This adds an index lookup; revisit page size with measured copy and selector costs. Only Zustand was added to the lockfile; its registry integrity matched and React peers were already present.

**In one sentence:** A change to one pair leaves all other row references intact.

**Visibility and retention.** Keep at most one logical reference per active key and one pending value per selected key. Hidden price messages still reach alerts; returning to visible flushes net changes once. A gap clears pending and logical values, not recorded triggers. Last published prices are not evidence of freshness. Dispose before replacing a session; consumers unsubscribe their selectors. The visibility listener is removed on disposal. The injected assessment supplies source freshness and acceptance. Test bounds (500 ms local age and 1,000 ms global silence) are synthetic, not live calibration. Transport and uncertain-resume signals remain external.

**In one sentence:** Hiding the page pauses price publication, not the evaluation of observed prices.

### Checkpoint 2.3 evidence, 2026-12-15 (UTC-03:00)

Uncommitted tree SHA-256 `4d49ac629134b0eb61db3720862b085b0b84496a7fbee603cb2c7e75d6f6987f` (milestone 1 method below). Windows, Node 26.14.0, pnpm 12.26.0, Vitest 5.1.2. `pnpm test`: 46 passed, including nine market tests, no market network. One fixed replay per grouping starting at 99: 99, 101, 99 yielded the same three accepted prices, one trigger at 101 and final 99. One packet produced zero additional publications; three packets published 101 then 99.

Burst seed 42, generation 1, 300 pairs, four virtual seconds. One visible run: 20 changed packets of 100 items produced 20 store publications; immediate packet repeats caused none. One hidden run: 2,000 delivered and accepted, at most 300 pending keys. After repeated and unknown inputs and narrowing selection to one pair, one pending key remained and resume published once. Disposal left zero active, logical and pending keys. These are deterministic store assertions with simulated visibility, not React renders, commits, heap measurements or browser throughput.

Local checks passed: frozen install, strict typecheck, lint, tests, Next 16.5.2 production build and the milestone 1 Chrome smoke (one sequence per width). Audit clean, exit 0. Remote CI unverified, no commit or remote. The approved Next age exception remains within its window.

## Decisions: checkpoint 2.2

```text
Normalized item + acceptance, freshness and continuity supplied by fixtures
  -> check source and generation -> handle gaps -> check eligibility
  -> evaluate matching native prices in arrival order -> updated book + new triggers
```

**Crossing, not presence.** Only an accepted, fresh miniTicker price for the same pair, quote currency and mode establishes a side. The first such price moves `pending` to `armed` outside the condition or `beyond` inside it, without firing. Leaving `beyond` arms the rule. Entering from `armed` records the price, source, generation and event time once. The `triggered` record survives interruptions until confirmed editing or explicit rearming. Creation, editing and rearming use the caller's latest trusted logical price, not the screen; without it they start pending.

For `above` use >= and for `below` use <=. Compare validated positive decimal strings in native units by aligning digits on both sides of the decimal point. This avoids binary rounding at equality without another library. Revisit if the feed starts using scientific notation. A bounded scan (default 50 total rules including triggered records) keeps updates simple; add an index only if the limit or measured cost justifies it.

**In one sentence:** An alert records the first observed crossing in a cycle even if the displayed price never changes.

**Continuity.** The caller supplies acceptance, freshness and gap decisions, not a timestamp heuristic. Reject abandoned sources and generations before handling gaps. Disconnect, uncertain resume, replacement without continuity, restore and global loss reset untriggered rules; confirmed pair loss resets only that pair. A fresh observation on the gap boundary can establish a new side but cannot fire. A continuous REST resnapshot keeps the reference. Silence on one pair is not global loss. Equal times do not imply duplicates. A repeated event rejected upstream cannot change the side. Crossings during gaps may be missed. Revisit signal production during transport integration; no live calibration, UI, persistence, system notification or visual scheduler is implemented here.

**In one sentence:** Missing coverage invalidates the comparison, not a previously recorded trigger.

### Checkpoint 2.2 evidence, 2026-12-15 (UTC-03:00)

Uncommitted tree SHA-256 `b090f3b525af02597fbb1b7f3d549b02ec64d26199f22b4c1438e2a6f29c9407` (milestone 1 method below). Windows, Node 26.14.0, pnpm 12.26.0, Vitest 5.1.2. `pnpm test`: 37 passed, including 14 alert cases. Fixed fixtures, no random seed or market requests. One replay per grouping: 99, 101, 99 in one packet and in three packets produced one trigger at 101 (event time 120001 ms) and a final price of 99 in both cases. Interleaved candles and REST data did not change the trigger. This verifies the domain contract, not browser scheduling.

Local checks passed: frozen install, typecheck, lint, tests, Next 16.5.2 production build and the milestone 1 Chrome smoke (one pass per width). Audit clean, exit 0. No dependency changes. Remote CI unverified; no commit or remote. The temporary Next age exception is still within its approved window.

## Decisions: checkpoint 2.1

```text
Demo (seed + clock) or fixtures -> message + source/generation/arrival
                                    | JSON + envelope + per-item validation
Validated catalog ----------------> ordered batch of indexed events or errors
                                    | price / candle / snapshot
```

**Price identity.** Only miniTicker `c` produces `price`. Keep `k.c` and REST history in `candle` (pair, UTC interval, opening time); REST history alone cannot confirm finality. A rolling REST ticker produces `snapshot`. A shared last-value field would let chart traffic change alert inputs. The isolation fixture keeps 99, 99, 101 and the same event times with or without chart and snapshot traffic. This is classification, not alert evaluation.

**In one sentence:** The origin of a number determines whether it belongs to the price series.

**Validation.** Zod 4.6.7 checks the catalog, envelope and individual records instead of rejecting a whole batch on one bad item. Preserve native quote, base and quote volumes and original decimal strings (48 characters maximum). Only catalog pairs in TRADING status qualify. Ignore obsolete sources/generations. Keep indexed ties, repeats and delays: neither equal time nor equal content proves identity. No cross-source sorting, freshness inference or downstream acceptance yet. Revisit validation costs only with measurements.

Local bounds: 10,000 catalog entries or batch items, 1,000 history rows, 4,000,000 UTF-16 code units per message before parsing. Reject oversized messages, never silently truncate; future transport must treat lost coverage as a gap. These are local guards, not exchange guarantees. Unknown symbols never grow the catalog.

**In one sentence:** Preserve each valid observation and its original position without guessing the order of unrelated feeds.

**Replay.** Use a seeded 32-bit generator and an injected monotonic clock instead of wall time or a WebSocket server. Synthetic event time starts at 2026-01-01 UTC; delayed delivery changes arrival time only. The clock must honor cancellation during waits. Duration is 1-60,000 ms, end exclusive. Each pair starts with one historical minute and a matching snapshot. No financial model or rolling-statistics equivalence is claimed. Revisit cadence after an authorized probe.

**In one sentence:** A slower consumer should see the same logical input, not a different experiment.

### Documented source assumptions, not live observations

Spot market-only REST host `data-api.binance.vision`: exchangeInfo weight 20, ticker/24hr weight 2 for one or up to 20 symbols, 40 for 21-100, 80 for all; klines weight 2, default 500 and maximum 1,000. No cache or HTTP requests here. Verify caching, rolling windows, volumes and deployment access before relying on them.

Combined streams on `stream.binance.com` or `data-stream.binance.vision` use `/stream?streams=...` and lowercase symbol names. `!miniTicker@arr` reports changes only at 1 s cadence; do not subscribe twice for individual tickers. UTC `kline_1m` updates every 2 s. Payload sizes remain unmeasured. Plan for 24 h rotation, serverShutdown, 1,024 streams, 300 connection attempts per IP per five minutes and five client-to-server messages per second including control frames. The browser handles protocol ping/pong (server ping every 20 s, pong deadline one minute); JS cannot inspect these frames. No live adapter or coverage guarantee in 2.1.

### Checkpoint 2.1 evidence, 2026-12-15 (UTC-03:00)

Uncommitted tree SHA-256 `f32cefce53937c812dd8bc6b4491bc605aaf333aeb837f56ac744b826b036981` using the milestone 1 method below. Windows 10.0.26200, Node 26.14.0, pnpm 12.26.0. Reviewed lockfile changes: Zod and Vitest 5.1.2 only as new direct dependencies; Vite 8.4.3 is a test peer, not the application builder. The milestone 1 age exception is still pending its cutoff.

`pnpm test`: 23 checks in two files, no market network. Seed 42, generation 1, four virtual seconds per profile, two matching runs plus a delayed replay and a seed 43 comparison. Counts below are per baseline run, not measured browser throughput or downstream acceptance.

| Profile | Pairs | Schedule                                       | Messages | Planned / delivered / validated items |
| ------- | ----- | ---------------------------------------------- | -------- | ------------------------------------- |
| calm    | 30    | One item every 200 ms                          | 20       | 20 / 20 / 20                          |
| burst   | 300   | Ten 100-item packets at 5 ms spacing every 2 s | 20       | 2,000 / 2,000 / 2,000                 |

Frozen install, strict typecheck, production build and the milestone 1 Chrome smoke passed (one sequence per width). Audit clean, exit 0. Workflow parsed locally with tests before build; remote CI unverified, no commit or remote. The simulator is not imported by the home page.

## Decisions: milestone 1

**First paint.** Render the validated cookie on the server and let CSS resolve System. Unlike a local-storage bootstrap this needs no inline theme script or hydration suppression. The route is dynamic; revisit if static caching becomes important. Cookie Store needs a compatible secure context (localhost works); on write failure the current view still changes and reports temporary use. This is not a complete CSP policy.

**In one sentence:** The server and browser start from the same choice without waiting for hydration.

**UI and compiler.** Next 16.5.2 App Router, React/DOM 19.3.1, TypeScript 7.0.2, official React Compiler plugin 1.0.0 and Tailwind 4.3.5. Use one CSS token registry rather than a parallel JS theme. Reviewed `pnpm dlx shadcn@4.24.1 add card button --view`; adapted only Card and Button. The dry run proposed an unexpected `cn` package; approved local `clsx` + `tailwind-merge` helper instead. Recheck generated imports on upgrades. No feed libraries before a feed exists; domain tests start at 2.1, browser automation with accessibility checks at 2.5.

**In one sentence:** Ship only controls in use and verify compiler output rather than assuming a flag works.

**Supply chain.** Exact versions and a two-document lockfile (17 toolchain and 225 project package entries, SHA-512 integrity). Reviewed platform binaries, Radix packages, both PostCSS versions and registry sources. Keep pnpm's 1,440-minute default explicit and strict for direct and transitive packages, reject missing timestamps and recheck frozen locks (`trustLockfile: false`). This can delay patches. For the approved security release only, exempted `next`, `@next/env` and the eight listed SWC binaries at exactly 16.5.2 rather than disabling checks or downgrading. An isolated frozen install without exceptions rejected the young entries (exit 1). Remove the list after 2026-12-16 18:55:02 UTC once all qualify and rerun frozen install. No automatic exception for future versions.

**In one sentence:** Make the urgent security fix reproducible without relaxing the policy for unrelated packages.

## Local evidence (2026-12-15, UTC-03:00)

Uncommitted Windows 10.0.26200 tree, SHA-256 `6b0f68c8a6f3811903697887cb35273d2b7dbbae7d2cd072558178092643f660` (Git untracked nonignored paths in listing order excluding README, each path + NUL + file bytes). No remote SHA; CI unverified. Workflow YAML parsed and steps inspected locally. Clean frozen install, typecheck, Biome 2.6.11, production build and smoke passed. `git hook run pre-commit` passed on the picker in an isolated index. `pnpm audit`: clean, exit 0; not a guarantee against unknown issues.

**Compiler proof.** After `pnpm build`, run this in PowerShell and compare the function with the Button source:

```powershell
Get-ChildItem .next/static/chunks -Recurse -Filter *.js | Select-String -Pattern '.{0,480}"data-slot":"button".{0,110}' -AllMatches | ForEach-Object { $_.Matches.Value }
```

Turbopack chunk `2cg3ohokd7j0g.js` contained `j=(0,f.c)(11)` in Button. The generated function checks props and classes in slots 7-9, writes the JSX to `j[10]` and reuses `i=j[10]` on a hit. No such cache exists in source. Minified identifiers may change. This proves transformation, not a performance gain.

**Smoke procedure.** With `pnpm start`, visit `/` at 360x800 and 1280x800. Switch OS preference with System selected. Tab through Light, Dark, System; use Enter, Space, Enter. Inspect focus, check mark, pressed state, cookie and server HTML for each selection. Reload and inspect console and horizontal overflow. Stop the server.

Chrome 158.0.8127.108 headless, local production server, one complete sequence per width via DevTools Protocol, no market load or seed. Reviewed four screenshots. No overflow or hydration errors observed. Minimum sampled text contrast from computed colors converted to sRGB: 7.69:1 light, 9.22:1 dark (rounded down). Not a full accessibility audit, frame-by-frame flash measurement or cross-browser test. Correction: the first keyboard probe omitted Enter text and did not activate Light; corrected the input events and reran without changing the app.
