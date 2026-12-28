# Running and checking Pulse

Use Git, Node 26.14.0 and pnpm 12.26.0 from the repository root. No API keys are needed. In PowerShell:

```powershell
$env:NEXT_TELEMETRY_DISABLED='1'
$env:STORYBOOK_DISABLE_TELEMETRY='1'
$env:PULSE_MODE='demo'
pnpm install --frozen-lockfile
```

For development, run `pnpm dev` and open localhost:3000. Stop it before building. The `prepare` script configures Husky; the pre-commit hook runs lint-staged on supported source and configuration files.

## Local checks

Run each command separately and stop on failure. Install the browser binaries once per Playwright version.

```sh
pnpm audit
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm storybook:build
pnpm exec playwright install chromium firefox webkit
pnpm e2e --max-failures=1
```

[Pulse checks](../.github/workflows/ci.yml) runs on pushes and pull requests. It installs browsers with `--with-deps`. Audit is separate: distinguish registry failure from a clean result, and triage findings by severity, exposure and mitigation. Typecheck generates Next route types before strict TypeScript checks. Biome treats warnings as errors.

Playwright manages two loopback servers: demo on 31725 and fixture-backed live on 31726. Keep both free. Server fixtures cover requests that browser interception cannot see. Chromium, Firefox and WebKit exercise the production build, including keyboard navigation, themes, responsive layouts and axe. Automated focus and accessibility-tree assertions cannot confirm speech; see the [manual checklist and outstanding limits](development-log.md#144-stability-and-accessibility).

## Capture recipe

After `pnpm build`, start the demo with `pnpm start -H 127.0.0.1 -p 31851`. Use a fresh browser profile at `http://127.0.0.1:31851`, not an existing watchlist. Use Calm, seed 42, reduced motion and dark system appearance. Wait for hydration, the accepted-item count to advance, fonts to load and layout to settle.

- Select Dark at 1280 × 1000. Wait for at least ten observed samples on every card before capturing the overview. Select Light and capture again. Switch to Dark and capture a 360 × 800 viewport.
- In a fresh 1280 × 960 session, let the feed advance, then choose **Refresh rankings**. Capture the entire section containing `#screener` with signed changes and table rows visible, not just its heading.
- In Price alerts, use **Prepare 99 → Create alert → Run crossing**. Capture the region after one trigger at 101, with the final price back at 99.
- Open `/coin/DEMO14USDT` and wait for the chart line to draw. Capture the detail viewport. Stop the server when finished.

Use Playwright page and locator screenshots without animations. The sequence is reproducible, not the exact clock or tick in each image. Refresh the [gallery](architecture.md#demo-gallery) when the interface changes.

## 17.7.1 Production depth policy

Windows, Node 26.14.0, pnpm 12.26.0, `f6403cb` plus local changes, build `W2BZ8LxjbtutphdSTWagn`. Frozen install, audit (no known vulnerabilities), typecheck, lint, 161 Vitest tests, production and Storybook builds passed. One `pnpm e2e --project=<browser> --max-failures=1` run per browser: Chromium, Firefox and WebKit each passed 67/67. Loopback fixtures emulate production with depth approval (31738) and without it (31739), holding quote clearance and rollout on. The approved case repeats the local lifecycle and demo isolation checks. The other keeps candles working without depth commands or book UI. Unit tests independently omit and corrupt each gate.

Separate network smoke, not a CI dependency: `node "$env:TEMP/pulse1771-f6403cb/smoke.cjs"` from the repository root with 31741 free. Chromium, local live opt-in, real Binance source, no seed. One visit each to BTCUSDT, ETHUSDT and SOLUSDT at 1440 × 930 then 390 × 844. All six checks found Current, the matching symbol, ten rows per side and no horizontal document overflow. Local screenshots and logs only; no claim about hosted availability, rights or sustained freshness.

## 17.7 Local live depth

Windows, Node 26.14.0, pnpm 12.26.0, `2380cd5` plus local changes, production build `ERzLbs8PZEJzBzSGj86i2`. Frozen install, audit (no known vulnerabilities), typecheck, lint (133 files), `pnpm test` (160 tests including 15 transport tests), application and Storybook builds passed. Controlled timers cover stale ACKs, A → B → A, timeout, rejected cleanup, gaps, duplicates, reconnection and independent price, candle and depth health. No market connection required.

`pnpm e2e --project=<browser> --max-failures=1 --reporter=list` passed 65 each in Chromium, Firefox and WebKit. Correction: the first Chromium run stopped after 12 passes because the new fixture occupied the isolation runner's port 31727. Moved only the new fixture to 31737, preserving the one-request positive control. Playwright starts the ordinary local live fixture without depth and the separate opt-in loopback fixture with depth. The latter verifies one socket, independent 1m/5m and depth commands, delayed data, compact axe, Home cleanup and no additional browser or server provider requests after demo reload and book navigation (default seed 42). Real endpoint availability, public clearance, CI and deployment unverified. Logs: `%TEMP%/pulse177-2380cd5/`.

## 17.6 Demo detail

Correction after CI #52: on Windows with local 17.7 changes, WebKit 27.2, demo Calm seed 42, paused clock, DEMO14USDT, 390 → 1440 → 360 px, the first narrow resize measured 372 px document width and zero chart width in 5/5 cycles before the CSS fix (`ERzLbs8PZEJzBzSGj86i2`), versus 360 and 304 px in 5/5 after (`BdhRNyygz2zxdMEedNn2w`). The local probe reproduced the transient overflow, not the exact timing of the Linux assertion. `pnpm e2e --project=webkit --max-failures=1 --repeat-each=5 -g 'narrow first entry'` passed 5/5 with the first resize and original 120-candle check. Local probe: `node "$env:TEMP/pulse-ci52/resize.cjs"` from the repository root with port 31725 free.

Windows, Node 26.14.0, pnpm 12.26.0, local 17.1–17.6 on `f768f45`, production build `TV6Y5VPEKPNcoUXWIXCap`. Frozen install, audit (no known vulnerabilities), typecheck, lint (131 files), 154 Vitest tests, application and Storybook builds passed. `pnpm e2e --project=<browser> --max-failures=1 --reporter=list` passed 64 each in WebKit, Chromium and Firefox. Includes axe on the compact book and simultaneous candles/book, A → B → A via Home, disconnect/reconnect and live fixture exclusions. Controlled demo time: one 1m and one 5m history read across fresh switches, no hidden refresh during 31 seconds, one 5m refresh on return. This does not resolve the earlier real-time startup observation.

Initial WebKit run reported 34 instead of 118 after rolling. Exact trigger unconfirmed. Protect keyboard selection against stationary pointer events; assert 119 before and 118 after advancing, retaining the same UTC opening. The focused WebKit check passed three repetitions before the final suite.

Local evidence: `%TEMP%/pulse176-f768f45/`, `node "$env:TEMP/pulse176-f768f45/visual.cjs"` from the repository root with port 31725 free. Chromium 160.0.8195.19, Calm seed 42, DEMO14USDT, running clock, 24 candles. One pass per Light/Dark/System and 360/390/768/1280/1440 px, 24 captures, no page overflow. Stacked at 360/390, mirrored at 768, simultaneous at 1280/1440 (book widths 343/320 px). Full-element captures may include the fixed mobile toolbar over scrollable rows. Not an E4 comparison, physical-device test or manual screen-reader review. CI and deployment unverified.

## 17.5 Order book panel

Windows, Node 26.14.0, pnpm 12.26.0, `f768f45` plus local 17.1–17.5, production build `toYoCgWw3d7kBFHKTeuem`. `pnpm test orderbook --bail=1` passed 31 tests; `pnpm test --bail=1` passed 154 including those 31. Application regression only: `pnpm e2e --project=<browser> --max-failures=1 --reporter=list` passed 62 each in Chromium, Firefox and WebKit. The panel is not mounted in the app.

After `pnpm storybook:build`, run `node "$env:TEMP/pulse175-f768f45/visual.cjs"` from the repository root on the evidence machine. Chromium 160.0.8195.19, DEMO14 Calm seed 42 plus edge fixtures. Each of 12 stories ran once at 390 and 720 px in Light and Dark, plus System at 456 px (light) and 720 px (dark, CSS zoom 200%). 72 captures, 48 scoped axe scans in Light/Dark without violations. No horizontal page overflow or measured cell clipping. Minimum sampled cell text contrast against card and bar colors: 6.58:1. CSS zoom is not native browser zoom; no physical device or manual screen reader run.

Check `light-390-top-ten.png` (334 px internal), `system-456-top-ten.png` (400 px mirrored), `dark-390-long-values.png` (wrapped decimals) and `visual1.log` in the same directory. The two-level case shows 20/60% bids and 80/100% asks in best-first order, with asks reversed when stacked. During a 2.2 s Dark 390 px replay, rows changed without scrolling or mutating the status text. A mismatched pair showed no previous rows.

## 17.4 Order book model and demo

Local Windows, Node 26.14.0, pnpm 12.26.0, `f768f45` plus uncommitted 17.1–17.4, production build `zwNsDqHJ0k0AfaV94dSKo`. `pnpm test orderbook --bail=1`: 28 passed. `pnpm test --bail=1`: 151 passed including those 28. The two-level fixture yielded a 0.01 spread, bid totals 0.1/0.3, ask totals 0.4/0.5 and common scale 0.5. Cases include 46 fractional digits, unsafe IDs, malformed levels, crossed and locked books, empty sides, symbol and generation mismatches.

Calm seed 42, three seconds of controlled replay: compare one run without depth with two runs sampling depth. Messages, candle observations and the triggered alert matched. Pause, disconnection and direct recovery are simulated inputs, not a transport test. `pnpm e2e --project=<browser> --max-failures=1 --reporter=list` passed 62 each in Chromium, Firefox and WebKit; `pnpm storybook:build` passed. These are regression checks only: no panel or live depth subscription yet. Logs: `%TEMP%/pulse174-f768f45`.

## 17.3 Chart inspection

Final local Playwright run: 62 passed each in Chromium, Firefox and WebKit (186 total, including axe). See `*-clock.log` in the evidence directory below.

Windows, Node 26.14.0, pnpm 12.26.0, `f768f45` plus local 17.1–17.3, production build `uPHxV47kxH0vssRvui7VX`. `pnpm test --bail=1`: 123 passed, including axis precision; `pnpm test bench --bail=1`: 15 of those tests. Use `pnpm e2e --project=<browser> --max-failures=1 --reporter=list` per browser. The BTCUSDT live fixture checks one socket, one history request per interval and no additional commands or reads across Line → Candles → Line at 24 and 120 in 1m and 5m. Compare the exact tooltip and accessible description, including unconfirmed status. A separate gap fixture checks pointer and keyboard selection.

DEMO14 Calm seed 42: control the clock during the single-read assertion, then resume for axe. An earlier real-time WebKit trace recorded two successful reads before the first selector tap; cause not established. This test isolates style changes, not interruption recovery. Check touch, reduced motion, resize, explicit 120, focus and UTC selection across rollover. Compact legends fixed a 717 px chart offset in WebKit without changing the <700 px check. Local evidence in `%TEMP%/pulse173-f768f45`: `webduplicate.zip`, `review2.cjs`, `review-final.log` and eight Chromium captures (one each at 390 × 844 and 1440 × 926, Light/Dark, 24/120). Dense candles remain harder to distinguish at 120 on mobile. Browser emulation and axe are not physical device or screen reader verification.

## 17.2 Isolated candle checks

Local `f768f45` plus uncommitted 17.1 documentation and 17.2 changes, Windows, Node 26.14.0, pnpm 12.26.0, demo build `EOgV0PRri4ICAXUGcHCx_`. `pnpm test --bail=1` passed 122 tests, including paired history/stream range rejection, revisions, finality, exact direction, extremes, missing slots and 24/120 windows at both intervals. `pnpm e2e --project=<browser> --max-failures=1 --reporter=list` passed 59 each in Chromium, Firefox and WebKit, exercising the existing Line application, not a selector.

After `pnpm storybook:build`, run the local `visual.cjs` from `%TEMP%/pulse172-f768f45` with Node from the repository root. Chromium 160.0.8195.19 checked each Detail/Plot story once at 390 and 900 px in Light and Dark: Line, Minute, Five Minutes, Gap, Flat, Single, Tiny and Empty. DEMO14 seed 42 with explicit edge fixtures. Check chart bounds, bar count, missing slots, invalid coordinates, horizontal overflow, keyboard endpoints and tooltip dismissal where applicable. Flat SVG lines have zero geometric height; inspect stroke and width rather than requiring a nonzero bounding height. 32 captures and 16 scoped axe scans at 390 px; see `review.png` and `visual3.log` in the same local directory. Not physical device or screen reader testing.

## 17.1 Detail baseline

Local production build `t6yKL74tJbRYUYBiFEKkY` from `f768f45`, before documentation edits. Windows x64 10.0.26300, i7-1355U, Node 26.14.0, pnpm 12.26.0, Chromium 160.0.8195.19. See [integration audit](decisions.md#171-detail-integration-audit). No hosted traffic or exchange latency measured.

Follow [E4](bench-14-3.md#protocol) unchanged: frozen install, benchmark tests, demo production build, `node bench/entry.mjs --limit=8`, then four batches with `--resume=<UUID>` on that build. Run `node bench/entry-report.mjs bench/entry-<UUID>.jsonl`. Five rotated rounds of eight conditions, 40 trials; seed 42, Calm/Burst, demo and simulated live, headed 360/1280 × 800. Demo Burst is a Home switch, not a direct document. No synthetic cold or warm demo Burst measurement. Do not pool sources or use the screenshot clock for E4.

Demo Calm medians (five per row). CLS is the worst unexpected shift window during observation. Times are milliseconds to the animation callback after a nonempty line, not proof of presentation, input readiness or field INP.

| Width |      CLS Home / cold / warm | Detail cold / warm / link (ms) |
| ----: | --------------------------: | -----------------------------: |
|   360 | 0.00869 / 0.03176 / 0.03627 |          512.5 / 316.1 / 211.6 |
|  1280 | 0.01238 / 0.01193 / 0.01117 |          468.6 / 380.2 / 162.6 |

Across all conditions, 19/40 link observations exceeded 200 ms. Retain tails: the 1280 demo Calm cold range was 327.1–2,427 ms. Both modes exceeded all three existing byte review thresholds below: Home 315,431 / 1,104,673, cold detail 414,450 / 1,438,879 and incremental chart 99,019 / 334,206 (transfer / decoded). Warm detail transferred zero external script bytes; Home had no chart-tagged chunk. The earlier 16.4 numbers refer to another build.

### Separate local probes

The 390 px captures show only part of the line above the bottom dock. In the separate E4 simulated live Calm run at 360 px, median cold and warm detail CLS were both 0.16869. Keep this as an existing review finding, not a demo result or a diagnosis.

For direct cold keyboard readiness, run `node <evidence-directory>/usable.cjs` from the project root in a fresh evidence directory. Five alternating rounds, fresh headless Chromium contexts, demo Calm DEMO14, seed 42, real clock, Dark, reduced motion. Measure from navigation origin through visible slider, Playwright Home key, selected index one and observed UTC/USDT tooltip text. Median [min, max] ms: 390 × 844 **286.3 [262.7, 477.1]**, 1440 × 926 **275.6 [266.8, 315.3]**. Raw: `usable.jsonl`. Includes automation and polling. Do not compare directly to headed E4 frame timings.

Local evidence directory `%TEMP%/pulse171-f768f45` (not shipped): `entry-e2b6a812-8633-47fc-aaf2-149a1da17697.jsonl`, `report.txt`, batch and gate logs, `probe.cjs`, JSON network snapshots and eight `demo-{width}-{theme}-{home|detail}.png` files. Run the saved probe with Node from the project root after E4 releases ports 31725/31726. Use a new output directory for the after run; copy the probe there, never overwrite the before files.

- Fresh Chromium context per 390 × 844 and 1440 × 926, Light and Dark, reduced motion, UTC, en-US. Calm seed 42; pause before navigation at 2026-12-26 14:00:10 UTC. Wait for screener, select theme, advance 8 s, capture Home, activate DEMO14, advance 1 s, wait for summary, advance 2 s and capture Line at scroll origin. Wait for fonts. Zero horizontal page overflow, sockets or subscription commands. One local 120-row 1m history request per detail. After capture, Home key on the chart slider revealed UTC and USDT; Escape dismissed the interaction. These are emulated viewports, not devices.
- One separate 1440 Dark Calm live fixture trace, not a performance sample. `e2e/live-server.cjs` and `bench/entry-browser.mjs` doubles: one socket throughout, initial price LIST, subscribe BTC 1m, unsubscribe 1m, subscribe 5m, unsubscribe 5m on return. One time check, six 60-row histories on Home, one 120-row history per detail interval, six card histories on return. No depth. The double acknowledges commands; it does not prove real stream availability or delivery of candle revisions.

### Comparison contract and test matrix

Repeat the same E4 and visual protocols on the final production build. Pair by source, profile, cache path and width, report median [min, max], nearest-rank p95, retained 1.5 IQR flags and absolute deltas. Review 200 ms actions, 25 ms frame p95, CLS changes and byte budgets, not automatic failures. For a separate usable-chart measure, use the later of the 120-row summary and observed curve frame as a readiness proxy, then check actual cursor response independently. Do not attribute causation to one run.

- Keep new scenarios separate: five matched trials each for Line, Candles, compact book and simultaneous panels where applicable. Use the same pair, clock, seed and dimensions. Record render cost, scripts, requests, socket commands and memory across repeated mount/unmount cycles with a Line control. New views have no historical before score.
- Data: Vitest history/stream revisions, gaps, exact levels and malformed messages; controlled transport ACKs, A → B → A, reconnect, stale state and cleanup. Require demo isolation in browser and server with a positive local live control. Reject incorrect prices, mixed pairs, residual streams, extra style-only requests or depth on Home.
- UI: reuse PriceCard stories as the component testing pattern. Exercise both intervals and windows, keyboard, pointer, touch, focus recovery, reduced motion and axe across Chromium, Firefox and WebKit. Check 360/390/768/1280/1440, orientation, 200% zoom, long values, Light/Dark/System, search, favorites, alerts and return navigation. Separate physical and assistive technology checks from emulation. Missing valid trials or failed mandatory checks block acceptance.

## 16.4 Layout check

Local production builds on `e2c66a1`: `5iyVI5SmAwTewH4kxL5lX` before and `sQBZAnCKGmHQQcxIF62rE` with the uncommitted layout fix. Windows 11, i7-1355U, Node 26.14.0, pnpm 12.26.0, Chromium 160.0.8195.19. Follow the [entry protocol](bench-14-3.md#protocol): `node bench/entry.mjs --limit=8`, four resumes per build, then `node bench/entry-report.mjs` with the corresponding JSONL. Each series has 40 trials, five per condition, using seed 42 and local fixtures only. These are lab measurements, not field metrics.

At 360 × 800, median Calm demo CLS fell from 0.22589 to 0.01922 on the overview, 0.25219 to 0.03757 on cold detail and 0.25219 to 0.02004 on warm detail. The shortcuts changed rows during hydration; snapshot labels and signed changes could shift subsequent cards. The new layout reserves space rather than truncating data. Some shift remains while chart status and shortcuts load.

External JavaScript bytes (transfer / decoded) still exceed the **review** thresholds in both modes. Count all `.js` resources, not just script initiators. The chart chunk was absent on the overview. Do not compare cumulative navigation bytes with a direct load.

| Path                |              Before |               After |    Review threshold |
| ------------------- | ------------------: | ------------------: | ------------------: |
| Home                | 313,330 / 1,100,211 | 313,331 / 1,100,206 | 311,000 / 1,092,000 |
| Direct detail, cold | 412,886 / 1,435,522 | 412,887 / 1,435,517 | 409,000 / 1,424,000 |
| Incremental chart   |    99,556 / 335,311 |    99,556 / 335,311 |    99,000 / 332,000 |

Using the [render and table protocol](bench-14-2.md), seed 42 and five rounds per condition:

- Before the layout fix, `node bench/screener.mjs` (`X94RyYpEWOMXdTWYj8eCR`) and its `--favorites` variant (`a7zxL_BfajfccYnQqwiDL`) both measured 3,615 vs 162 median Burst table descendants, full vs virtual (95.5% fewer). The fix does not change the table DOM.
- After the fix, `node bench/run.mjs --subscriptions` (`CGytBovijC0RLWe8nw846`, 20 trials of 30 seconds) measured six cards under message publication. Granular subscriptions produced median render counts of 58 on the 100 items/s proxy and 288 in Burst, with 7.7 and 22.5 ms total React render time per trial respectively. This isolated profiler does not measure full-page paint or field responsiveness.
