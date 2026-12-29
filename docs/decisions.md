# Decisions

## Error recovery (Etapa D)

**Correction.** At `5dd9a50`, a render failure caught in [MarketSessionRoot](../src/features/feed/market-session-root.tsx) unmounted the session and ran its cleanup. The earlier rehearsal on `ZCmDjn9c-NlMG6rPb7NRk` verified heading focus and header retention for [route errors](../src/app/error.tsx), document replacement and [CSP-compatible styles](../src/app/global-error.module.css) for [root errors](../src/app/global-error.tsx), and no retry loop or observed CSP violation. It did not establish feed continuity.

[MarketShell](../src/features/feed/market-shell.tsx) now wraps only screen content in an [ErrorBoundary](../src/components/error-boundary.tsx). DemoSession and LiveSession own the feed above it. The header and navigation remain mounted; links to sections inside the failed screen have no target until recovery. Try again or a pathname change clears the screen error without replacing the session. The [outer fallback](../src/features/feed/session-fallback.tsx) instead reports an interrupted session and offers a restart. Neither boundary handles transport failures or asynchronous work.

**Local rehearsal.** In separate production runs, create an alert, wait for accepted prices, then temporarily throw during PriceCard or Detail rendering. Compare the session start stamp, accepted prices and cleanup calls before, during and after the fallback. Remove the fault and retry Home, or navigate from Detail to Home without reloading. Both Demo and simulated Live kept processing prices under the same session identity. Live kept one main socket, triggered once at 101 during the fault and fired a new rule at 103 after recovery. Demo's 99 → 101 → 99 scenario ran after recovery, not during the fault. Detail subscriptions were released normally. These temporary probes were removed; this is not a heap audit or a guarantee for failures of the session itself.

## Market sessions and test transport

The [layout](../src/app/layout.tsx) keeps [MarketSessionRoot](../src/features/feed/market-session-root.tsx) mounted across market routes. [Demo](../src/features/feed/demo-session.tsx) and [Live](../src/features/feed/live-session.tsx) own their effects and cleanup. Both use the same shell and [health panel](../src/features/feed/feed-health.tsx). The source key still scopes the watchlist. Splitting the modules does not change sampling or subscription timing.

The [server policy](../src/features/feed/mode.ts) alone authorizes the [intercepted transport](../src/features/feed/intercepted.tsx). A module-level `next/dynamic` import keeps it in the same production build without shipping its loopback dialer on ordinary visits. A separate test build would not exercise the same artifact. The authorized branch may preload its chunk; the chunk is public, not a security boundary.

Local check on Windows, base `44f42bf` plus uncommitted changes, Next.js 16.5.2, Playwright 1.66.0, Chromium 160.0.8195.19. After `pnpm build`, a temporary Playwright probe opened Home and detail directly, once each in fresh contexts per mode. Demo used Calm seed 42 and DEMO14; simulated Live used the depth fixture and BTC; the positive control used the authorized E2E header on the Demo routes. The original build `X7YEbYMV7wvtpTARoPPlf` delivered the combined module in all six visits. Build `C2W8_wUMzGNnNDNFonYBx` requested the isolated chunk only in the two controls, once each. No request or preload/prefetch hint for it appeared in the four ordinary visits. This checks delivery, not a speed improvement. Repeat after changing the import graph or bundler.

## WebKit mobile chart displacement (Etapa C)

At 701 × 926 in WebKit, the chart top exceeded 700 px intermittently. Two independent +28 px shifts caused it: the header status paragraph wrapping under concurrency ("No recent updates" on a narrow flex item) and a transient "Loading history…" paragraph below the chart title pushing the plot down. The header fix uses `max-sm:flex-[1_1_9rem] max-sm:text-end` so the status shares the row without wrapping. The loading label moved inline with the chart title container (`min-h-11 flex-col justify-center`) so it occupies the same vertical space as the heading, never shifting the chart. A regression test (`mobile chart stays in place through history loading and feed silence`) freezes the demo clock, intercepts `/api/klines`, and asserts the chart top stays below 700 px and remains stable after history loads, silence triggers, and "No recent updates" appears. The geometry visual probe confirmed zero overflow/collision across 5 viewports × 2 themes × 4 states (silent/streaming × loading/loaded) on both WebKit and Chromium, including CSS zoom 200 % at 1280 px. Revisit if the header layout, status text, or chart title container changes. **In one sentence:** Keep each status label in its own flex row so neither wraps into the chart's vertical budget.

## Mobile hydration and Demo time

**Correction to the 18.6 Firefox observation.** [CI #61](https://github.com/lucaasmgva/pulse/actions/runs/52516159641/job/162473765321) failed before measuring the second card. On Windows, Firefox reproduced the missing first polyline on `6cfb836`, build `qjDeSsx_4ioxBwm30tOR-`, with `pnpm e2e --project=firefox --grep=across.hydration --repeat-each=10 --max-failures=1`. The local failure snapshot showed Demo connected and DEMO14 with only one observation. A curve needs two. The remote observation count is unknown.

Keep the JavaScript-disabled reference at 360 × 800. On the hydrated page, reuse `openPopulatedDashboard` to advance eight seconds of Demo time and require six chart sliders. Still require the first polyline and loaded fonts before comparing the second card's vertical position within 2 px. This tests populated layout, not elapsed time to the first curve or transient shifts. Revisit the simulated interval if Calm sampling or the default seed changes.

## Card inspection after touch navigation

[CI #60](https://github.com/lucaasmgva/pulse/actions/runs/52511440024/job/162457943478) on `dd3c23f` reported sample 5 of 5 instead of 1 after a left-edge hover in WebKit. An inactive cursor also reports the last sample, so that value alone cannot distinguish an inactive chart from a selection at the right edge. No trace was uploaded. The original test passed ten local WebKit repeats on Windows (Playwright 1.66.0, build `XGCKGBzrJL95OHB0lL1OG`). A separate Demo probe observed the first sample at all five widths on three direct and three two-step passes. Neither identifies the remote cause.

After tapping Market overview, hover the target card's slider and require its tooltip before moving to x=1, y=12. This separates activation from movement, but does not reproduce a single jump straight to the edge. Keep the exact value, currency, keyboard, dismissal and watchlist assertions. Do not synthesize pointer events, change runtime behavior or extend timeouts. If it recurs, inspect pointer and scroll events at the failed step.

## 18.6 Focus after navigation and recovery

Chromium lost focus to the body after the retry control disappeared or the detail route closed. Focusing the overview without scrolling also left it 1,501 px above the restored search viewport. Keep the row href, not its DOM node. On return without another focus target or fragment, wait one animation frame for virtual measurement, then focus the row or fall back to search. A card return uses the overview. Do not pin recycled rows or wait on a polling loop. For card recovery, transfer focus only when the departing retry button still owns it. The figure stays outside sequential navigation; Tab then reaches the recovered cursor without opening its tooltip on completion. Review if route ownership, table measurement or cursor order changes. See [18.6 checks](testing.md#186-stability-and-accessibility).

## 18.5 Entry measurements

Keep the 18.4 runtime. [E4 and separate traces](testing.md#185-entry-and-interaction) reproduced small shifts during hydration and history loading, not the earlier 0.15950 live detail CLS. The current HEAD already differs from the 17.8 evidence build. Do not claim an 18.x fix, hide status text or add permanent space for a transient label. Recheck if mobile shifts exceed 0.10 or the shell changes.

Home, direct detail and incremental chart bytes exceeded the existing review thresholds on both trees. The increase since HEAD is real; a shared chunk is not an exclusive module cost. No split attempted: the plot and book table already load separately and opening has long tails. Reconsider only with measured savings and comparable opening and keyboard trials. No changes to the E1–E3 paths in this checkpoint.

## 18.4 Exact detail prices and compact depth

Exchange padding made a 296 px book stack totals even when three columns fit. Group the integer with en-US `Intl.NumberFormat` and `BigInt`, then trim only trailing fractional zeros. Keep at least two places for USDT prices and spreads, none for amounts and totals. Use the same display rule for the detail quote, candle summary, OHLC and cursor. Compare closes as decimal strings. Floating-point formatting could collapse adjacent levels; geometry still uses approximate numbers, not the other way around.

Estimate space from displayed strings and font size. Keep the wide mirror and let narrow cells wrap rather than truncate or force a nested scroll area. Revisit the estimate if type metrics change or real updates repeatedly cross a layout threshold. In local Chromium at 390 and 1440 px, the padded BTC fixture fell from 1,220 to 780 px with all 20 rows. Extreme quantities still need more lines. CSS zoom is not native browser zoom.

In one sentence: remove exchange padding, not market precision, before deciding whether totals fit beside amounts.

## 18.3 History recovery

**Correction to 11.4:** The mounted card made one request in 121 seconds after a 503, with no way to recover. A 429 on BTC still allowed the other five scheduled reads. Keep the per-board TanStack Query 5.90.21 keys, stagger, cache lifetime and no automatic retries. A manual refetch joins a pending read instead of canceling and replacing it. A successful read restores the minute cycle. Keep the last graph with a warning or the separate session series during recovery. The detail still owns its independent cache and intervals.

Network failures, timeouts, 5xx and provider limits allow an explicit retry. Permanent HTTP errors and rejected data do not. Offline, hidden and disposed cards cannot issue a retry. A visible card skipped during a limit waits for user action, not a timer-driven replay. The one deadline timer per mounted surface only updates availability. Keep the button outside the stretched link and cursor.

Share the longest observed REST deadline across browser-side Live histories and clock reads. Honor exposed `Retry-After` seconds or HTTP dates; use two minutes for 429 or three days for 418 without a usable deadline. `pulse:live:rest-until` holds only an expiry in epoch milliseconds. Storage is best effort, not an atomic IP-wide lock: other devices, origins, concurrent requests and blocked storage limit coordination. No requests are pooled or redirected. Revisit if the provider contract or six-card budget changes.

## 18.2 Quote source and gaps

**Correction:** Returning to a card with zero samples relabeled an accepted tick as a snapshot in both modes. A Live card without candle history joined two old samples to the first price after reconnect. Publish `kind` in the same immutable row as the quote, even when the numbers match. Select it separately so close-only subscribers stay quiet. The session supplies the provider. Neither candles nor depth supply the traded price.

`Received` measures local elapsed time. A snapshot has unknown event age. Live freshness uses the existing calibrated event clock and coverage checks, not cache age or socket status. Keep the timestamp in the session rather than publishing every clock change to the table. Keep the last quote through a price interruption but clear the visible Live fallback buffers. Demo already starts a new window on the next accepted tick. This costs the previous curve, not the price; reconsider segmented rendering if pre-gap history becomes necessary.

`reconcile.test.ts` covers equal prices, rejected ticks and late REST. `transport.test.ts` distinguishes a quiet symbol from global silence and checks depth, alert continuity and event expiry. The diagnostics and Live browser tests return without another tick and exercise a failed history request, disconnect and a one-point restart. These are local fixtures, not evidence of provider availability.

## 18.1 Alert recovery

**Correction:** A missing market rejected the entire set. After the warning, saving C overwrote A, B and triggered D. The same write replaced malformed JSON and future versions. The alert store now validates the complete v1 envelope before enabling writes, using the existing synchronous preference adapter and Zustand view. An empty key is not the same as an absent key. Invalid data, duplicate IDs, mismatched mode or quote, and inconsistent triggers block saving. Keep the original bytes, check browser storage and reload with compatible data before reapplying session changes. Do not clear the key automatically.

An unavailable nonterminal rule gets an optional `suspended: true` in the same v1 record, written once on detection. Existing records need no rewrite otherwise. A suspended rule counts toward 50 but cannot watch prices, trigger or resume on a gap. Reload with the original trading pair, review the threshold and select **Resume**. This removes the marker and waits for the next fresh observation. Terminal records stay silent. Demo validates against the complete Burst catalog; switching to Calm alone does not suspend a Burst rule.

The alert preferences tests inspect raw storage across creation, edits, reloads, quota errors and stale writes. The adapter compares against the last successful read or write, not an atomic transaction. Reload after a conflict. Failed writes cannot guarantee a durable suspension or trigger; review saved rules after reload. Older clients do not understand the marker. Close older tabs before recovery.

## 17.8 Reserve space before paint

At 1280 px the hydrated chart briefly used 1,168 px before shrinking to 801 px. The observer-only layout showed tabs for one frame. Measure the initial content width (client width less horizontal padding) in a layout effect, then keep ResizeObserver for later changes, including fractional widths. This costs one synchronous measurement when the layout becomes eligible. Do not duplicate panel trees, hide shifts with clipping or infer the layout from the viewport. Keep the 1,056 px breakpoint and the narrow transition guard. Check the first frame in Playwright, separately from [E4 and the keyboard probe](testing.md#178-integrated-review).

On compact charts only, tighten wrapped control and history gaps from 8 to 4 px. Retain 44 px targets, units, status and the original WebKit assertion. Revisit with changes to text length, chart sizing or the mobile dock.

## 17.7.1 Production depth remains off by default

Do not reuse quote clearance or the loopback switch for public depth. Separate server-side approval from rollout so a depth-only rollback can keep approved charts available. This adds two configuration checks but no new client control, endpoint or socket. Local fixtures cover both outcomes, not a deployed environment. Revisit the [release conditions](live-data.md#production-depth) before any activation.

## 17.7 Independent subscriptions

Keep one socket and one outstanding command, spaced at least 400 ms apart. Confirm the price stream first. Reconcile each chart/book target by stream and selection version after every acknowledgement; retire obsolete subscriptions before reuse, including A → B → A. A late acknowledgement may require cleanup but cannot activate the old selection. Discard frames outside the confirmed selection and socket generation. The protocol has no per-selection tag inside a snapshot; the unsubscribe and subscribe acknowledgements form the ordering boundary.

Unlike a socket failure, a depth subscription rejection marks only the book unavailable. On a missing acknowledgement after five seconds, request removal of the uncertain subscription. Retry failed removals with capped backoff while ignoring those frames; physical removal needs an acknowledgement or socket closure. A new panel mount can retry. The panel supplies its decoder lazily and owns its reading, outside the price store and dashboard report. [Local depth policy](live-data.md#local-depth).

## 17.6 Demo detail

Correction after CI #52: the content width can shrink before the observer updates `data-wide`. Keep the 320 px minimum on wide cards, cap it at half the available width and span both columns below 1,056 px until the tabs take over. Check the first narrow resize event as well as the final 120-candle layout. Do not clip the page or delay the original assertion.

Measure the card content box, not the viewport. At 1,440 px the card has 1,088 usable pixels, so 1,100 would hide the sidebar. At 1,056, a 24 px gap and 320 px minimum sidebar leave 712 px for the chart. Keep asks above spread and bids below in the sidebar. In tabs, mirror only when the panel's own digit and 400 px checks pass. A container query reflows the quote and alert. The last selected compact tab survives widening unless focus moves to the other panel.

Keep the query observer and interval state in place because inactive queries have zero cache lifetime. While reading the book alone, keep demo observations but return no chart, disable history fetching and let the existing query reconcile on return. No preference writes. The lazy demo panel samples the published quote on the session clock, nominally once a second, without a second replay or timer. It stops on pause, hides other generations and unmounts when not visible. Uncovered pairs are unavailable. Offers never set the traded price or trigger alerts. Live keeps its original layout and transport.

## 17.5 Order book panel

Measure the panel content with ResizeObserver. In compact mode, mirror Bids and Asks only from 400 CSS px and when estimated digit widths fit. Otherwise stack the tables, reversing asks only for display. At 334 px the demo fits a total column. Longer numbers can wrap; move totals under amounts rather than round distinct prices together. Recheck font and width assumptions in the integrated layout.

Use the same maximum for both CSS bar widths. Label best offers and spread separately; the panel never derives a traded price. Keep age and rows outside the status announcement. Retain stale offers only for the selected source, symbol and generation. The isolated component receives connection state and age, not a subscription. [Visual checks](testing.md#175-order-book-panel).

## 17.4 Partial order book

One combined message replaces both sides of the Top 10 window. Validate the active catalog entry, source, generation, expected lowercase depth stream and monotonic receipt timestamp supplied by the caller. Cap input at 8,192 characters and reject unsafe update IDs rather than comparing rounded numbers. Reject invalid tuples, equivalent duplicate prices, locked or crossed books and more than ten levels per side. A missing array is invalid; an empty array clears that side and makes the spread unavailable.

Keep price and quantity strings. The existing 48-character decimal bound permits at most 46 fractional places. Scale to integers for exact subtraction in quote units and addition in base units. Sort bids descending and asks ascending before accumulating. Both sides use the larger total; a null scale means no bars. Reverse asks only for presentation.

Sample the demo on one-second steps using the pair's simulated reference, seed and elapsed time. Supply receipt time separately. Pausing or disconnecting yields no sample; resume at the current step without replaying missed books. The generator owns neither a timer nor a connection. It cannot update the market price or alerts. No REST bootstrap, diff reconstruction or live subscription in this module.

## 17.3 Chart type and inspection

Keep the representation in Detail, outside the query key and subscription. Render only the selected plot. Start in Line with 120 rows. On first entry to Candles, sample the chart panel once: below 512 CSS px prefer 24 unless the user already picked a window, including 120. Resizing never changes the choice. Changing interval in Line retains its existing full-window reset; changing interval in Candles keeps the visible window. No stored preference.

Use the actual nearest UTC opening, not a synthetic point in a gap. Track the selected opening across revisions and window shifts; fall back to the oldest visible row after expiry. Keep the shared cursor index-based for cards. Candle inspection uses original decimal text and exact direction, with no live region for ticks. Keep the summary and latest OHLC outside the lazy chart. At compact widths retain accessible group legends without spending two visible rows on labels.

## 17.2 OHLC rendering

**Correction to 17.1:** history and kline stream now share a decimal range check in `feed/contracts.ts` before paint. Use original decimals to determine direction. Only projection uses numeric coordinates. Keep the existing finality and revision rules. No additional queries, socket or cache.

Use the installed Recharts 3.8.0 public plot area and axis scale hooks (verified in the package declarations). `coin/candle-geometry.ts` reserves half an interval at each edge and derives body width from one interval, never from the distance to the next record. Missing time stays empty. The price domain includes all visible wicks with padding even for a constant series. Hollow rising bodies, filled falling bodies and horizontal dojis do not depend on color alone. Very dense windows trade body detail for coverage; no artificial minimum price movement. The Storybook variant uses the existing cursor. Keep Line as the application default and defer the representation control and full inspection until separately approved.

## 17.1 Detail integration audit

Baseline only, `f768f45`. The [measurements](testing.md#171-detail-baseline) describe Line, not a released candle or book view. Keep the overview grid and sparklines unchanged. No trading controls, balances, order submission or account flows.

### Price history and session boundaries

- Demo: `feed/diagnostic-session.ts` owns replay. `coin/fixture.ts` aggregates the same two-second samples into 1m and 5m OHLC. `coin/detail.tsx` checks the local history envelope, symbol, seed, interval, cursor, duplicates and time bounds. Historical rows are closed. Visible observations update every two seconds, retaining two recent bars and finalizing the previous one on an adjacent rollover. A jump is not a synthetic fill.
- Live: `coin/candles.ts` fetches no-store REST klines (5 s timeout, 128,000 character guard). Openings must increase; the last REST row is unconfirmed, not necessarily closed. `feed/contracts.ts` normalizes decimal strings, active catalog membership, spans and source/generation. `decode` checks the OHLC range. The socket path instead goes through `transport.ts` → `market.ts` → `live-feed.ts` → `diagnostics.tsx` → `Series`. Check range parity before relying on stream extremes; do not infer it from the REST decoder. Only fresh events for the selected symbol and interval reach the chart. Earlier openings and revisions of a closed opening are rejected. The stream closure flag is authoritative for an open row.
- `merge` keys by UTC opening, protects closed rows, ignores older/equal non-final revisions, sorts and caps at 120. `gapBefore` treats a non-final predecessor or non-contiguous time as a break. `coin/plot.tsx` plots closes with explicit breaks, not OHLC geometry. `market/chart-cursor.tsx` uses a selected index; a rolling window can move the corresponding time. Preserve UTC identity, keyboard inspection and text fallback. Keep the header quote and alert crossings independent of candles and offers.
- `Detail` owns the QueryClient. `Series` is keyed by interval; the query includes source, pair, interval, seed, generation and cursor. The 24/120 window is a local slice. With 30 s stale time, previous placeholder data and zero GC time, unmounting the query observer risks cache loss. Keep the observer separate from visible drawing. Check old-generation events and stale placeholder handling on reconnect. `feed/reconcile.ts` handles price snapshots, not historical candle recovery.

### Transport and layout constraints

- One combined socket starts with `!miniTicker@arr`. One desired/confirmed dynamic string and one pending command mean a second selection can evict the kline. Keep serialized commands, initial LIST confirmation, IDs, 400 ms pacing, 5 s ACK deadline, backoff, shutdown and generation checks. Track desired and confirmed membership by stream, reconcile after ACK, route only current confirmed messages. Separate book freshness and failures from price/candle Health. Preserve visibility checks, freeze/stop and resume. No book outside a visible eligible detail panel.
- `src/proxy.ts` restricts demo to self and live to the existing additional hosts `data-api.binance.vision` (HTTPS) and `data-stream.binance.vision` (WSS). Keep `feed/mode.ts`, CSP and the allowlist unchanged. Existing live approval is not proof of depth coverage or redistribution rights. New public exposure remains blocked pending verification.
- Use all three supplied crops for cumulative row bars and a shared Chart / Order Book slot only. Keep Pulse navigation, fixed summary position, tabular units, focus, light/dark/system tokens in `src/styles/tokens.css`, container rules in `src/app/globals.css` and existing `chart-segments` fieldsets with pressed buttons. Line stays default. No new dependency.
- At 390 and 1440 CSS px, main measured 350 and 1,136 px; the current chart measured 326 and 760 px. Measure the actual panel container, not the screen. Trial 1,100 px for simultaneous chart/book (about 70/30); otherwise start on Chart with one accessible panel. A narrow sidebar needs stacked asks, spread and bids. Trial mirroring in compact mode only when the book itself has at least 400 px and four columns fit; otherwise stack. Keep distinct prices, quantities and secondary totals. These are hypotheses, not validated breakpoints.

## 15.3 Verify the deployment independently

The About link conflicted with the README. Rather than follow an unconfirmed host or equate passing CI with production, match the repository, SHA, production target and alias in deployment metadata before opening the site. Then check actual source labels, stream activity and chart rendering. This requires separate access and a short authorized browser session. [Results](development-log.md#153-external-verification) establish a point-in-time observation, not availability in every region. Repeat after a deployment or alias change; hold release if the evidence disagrees.

**In one sentence:** CI identifies the tested commit, deployment metadata identifies the target, and the browser shows what worked there.

## 15.2 Rehearse locally before release

A live market cannot guarantee a crossing during a short presentation. Use the labeled Calm simulation and a fresh profile instead of waiting for a trade or presenting a recording as live. Switch to Burst only after inspecting the final price. Restarting the profile releases the held DEMO1 price. This order makes the result observable but says nothing about exchange availability.

The [rehearsal](release-readiness.md#guided-demo) checks the actual screener and card labels, which differ for the same favorite. Keep the timing separate from a spoken demo and from the existing performance trials. Rehearse again after changes to navigation, simulator defaults or accessible names. Playwright 1.66.0: [locator assertions and snapshots](https://playwright.dev/docs/api/class-locator#locator-aria-snapshot) and [test CLI](https://playwright.dev/docs/test-cli).

**In one sentence:** Reproduce the crossing locally and verify the deployed revision independently.

## 15.1 Product documentation

The introduction still called Pulse milestone 10 and put an old production observation next to current setup instructions. A longer chronological README would make it harder to distinguish the deployed build from a measured one. Instead, keep one demo overview and a worked crossing in the README. Link the other five views, dated observations and original trial tables. The [migration inventory](development-log.md#151-documentation-and-demo-captures) tracks the move, including the old CI corrections in [navigation](#121-market-navigation) and [screener tests](#123-screener-and-alert-forms).

Static images cost storage and need refreshing, but avoid a recording dependency and let readers inspect a specific state. Revisit video only if stills cannot explain a time-dependent interaction. The workflow badge follows main, not the served application. See [workflow badges](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge), [GitHub diagrams](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams) and [Playwright screenshots](https://playwright.dev/docs/screenshots) (local Playwright 1.66.0).

**In one sentence:** Show what a user can do first, then let readers trace each claim to the build that supports it.

## 14.4 Stability and accessibility

**Correction:** Withdraw the initial no-growth conclusion. Matched post-GC samples increased at every schedule position in the [replacement session](development-log.md#144-stability-and-accessibility). Do not dismiss this as normal caching or label it an application leak without attribution. Compare a preheated control with and without CDP reconnects and inspect retaining paths before changing cleanup or cache policy. Playwright 1.66.0 attached to Chromium did not reliably expose native visibility changes, so the benchmark disconnects the driver during the switch and verifies trusted events. That improves coverage but adds instrumentation overhead.

**Correction after reproduction:** The original last-writer-wins policy lost an edit in each store. Use one synchronous adapter per persisted store and source, retaining the last raw value read or successfully written. Compare before write or removal, stop saving that store on mismatch and report the conflict. Reload and reapply rather than merging alert definitions, references or trigger states. Existing validation, migration and in-memory fallback still apply. This adds one storage read per write and one retained string per store. No new listeners, dependencies or trigger logic. Each tab can still announce its own crossing. Revisit for simultaneous edits or an exactly-once delivery requirement. Checked the installed Zustand 5.1.0 StateStorage interface, [persist reference](https://zustand.docs.pmnd.rs/reference/middlewares/persist) and [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html): read and write are not an atomic transaction.

**Follow-up:** A static button control reproduced driver-related growth (+13 listeners per reconnect). Preheat the chart and profiles, keep a single connection through the end census and verify native suspension separately afterward. This loses in-window suspension measurements but avoids guessing a correction factor. Keep the historical data separate. Split the long keyboard traversal from the two theme scans and six screenshots to isolate failures without weakening checks or raising timeouts. Revisit if the full run still times out.

**Local verification:** The full suite passed in 209.3 s with the original two workers and 240 s global limit. In the [single-connection session](development-log.md#144-stability-and-accessibility), document wrapper counts held steady, but five matched post-GC series rose. Different builds, warmup and lifecycle schedules preclude attributing the difference solely to the driver. No speculative production fix: inspect retaining paths if the trend persists under a fixed workload.

**Accessible feedback:** Disabling the focused Run crossing button left focus on the document body. Return focus to the adjacent Prepare 99 button only when the activating control owns focus. Keep empty, atomic status regions mounted for storage warnings instead of inserting the region and message together or moving focus to a warning. This adds two small nodes on home, not a feed subscription. See [W3C ARIA22](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22) and [Playwright ARIA snapshots](https://playwright.dev/docs/aria-snapshots) (local Playwright 1.66.0). Browser checks cannot confirm spoken output. Revisit if manual testing finds missed or repeated speech.

In one sentence: Reject detectable stale writes without changing active local rules, and keep feedback accessible without stealing focus.

## 14.3 Automatic detail entry

Keep automatic detail loading for now, not because it met every target. The home route avoids the chart chunk but both sources download chunks containing the simulator and live transport. This is cross-mode delivery, not evidence of cross-mode traffic. Deferring until another click changes the task; a fair future comparison must hold navigation, data and cache state constant. There is no evidence here for changing chart libraries. Review on the next route, source or bundler change. [Observed costs and proposed limits](bench-14-3.md).

Playwright 1.66.0 on the local installation: use pre-navigation doubles instead of HTTP routing to retain browser caching. Use Resource Timing transfer and decoded body sizes, and CLS session windows instead of a lifetime sum. The current Playwright Page reference, W3C Resource Timing and web.dev CLS guidance were checked after collection, not before implementation. No automated size gate: one production build cannot establish variation across revisions.

**Correction (Playwright timeout).** Three timing-sensitive E2E tests depended on real-time scheduling to advance the demo simulator. Under machine load the 300 ms gap threshold fired spurious interruptions that invalidated card history and cascaded into slower assertions. Install [page.clock](https://playwright.dev/docs/clock) in those tests to decouple from real-time jitter. Use `runFor` for deterministic tick advancement and `resume` before assertions that need live timers. Restructure the late-history test with URL-matched route handlers and explicit response guards instead of a shared wildcard handler with a boolean flag. No application code changed. See [local evidence](development-log.md#143-automatic-detail-entry).

In one sentence: Protect the home route without mistaking a fast warm reopen for fast initial detail entry.

## 14.2 Publication, subscriptions and table size

Keep `message`, granular subscriptions and the virtual table. The priority proxy did not benefit consistently from deferred publication, broad subscriptions increased React work, and a full table missed the opportunity to remove 95.5% of Burst descendants. Virtualization also costs complexity and did not lower median synthetic interaction p95 in the original Calm series. Recheck after feed, scheduler or table changes. [Evidence and limitations](bench-14-2.md).

Use Node 26 synchronous append with flush for each completed observation and Playwright initialization before application scripts to pin the table variant. React 19 profiling adds overhead; compare variants within one build, not absolute timings across builds. No new production code or dependencies.

## 14.1 Correctness before performance

The original replay already compared ordered accepted batches, rejections, triggers, alerts, candle history and published state. It did not exercise the observed price series in the card runner. Share its collector between the runner and tests, not a second implementation or a new application store. Keep the engine-only path: passing a sample callback changes which selectors the experiment subscribes to. The extra three cases check the last 60 of 62 same-packet observations, a mismatched generation with malformed JSON, fixed delivery totals and an empty frame queue after draining. See the [coverage matrix](development-log.md#141-correctness-before-performance).

Keep `message` in production. Matching only final prices would miss intermediate crossings. Equality is checked on public behavior, not private memory: ordered accepted events, alert state, logical counts, history and the final published view. Replay forces freshness and has no network; separate transport and reconciliation tests cover discontinuity. The card action is synthetic, not a watchlist measurement. Recheck after any change to sampling, publication, fixtures or selectors. A mismatch blocks timing. Reference: [Vitest test API](https://vitest.dev/api/test) and [reporters](https://vitest.dev/guide/reporters), tested with 5.1.2.

**In one sentence:** Compare every accepted decision and retained sample, not just the last price.

## 12.3 Screener and alert forms

The sticky header and right-aligned prices already worked, but the ranking had no visible capture time. Store a client timestamp with each existing snapshot. Show UTC, not exchange time or individual price age. Typing and ticks leave the snapshot alone; refresh, movement, sort and navigation restoration capture again. Keep [TanStack Table sorting](https://tanstack.com/table/v8/docs/guide/sorting) (8.21.3) and the logical row indices. Use [Tailwind container queries](https://tailwindcss.com/docs/responsive-design) (4.3.5) rather than a second mobile table. Stable numeric columns cost 64 extra CSS pixels of horizontal scrolling at small widths. Show a hint and keep empty feedback outside that scroll area.

Use the shared button and [native groups](https://www.w3.org/WAI/tutorials/forms/grouping/) for each rule. A save failure does not mean the threshold is invalid. Stacking actions costs vertical space but leaves room for the error and the controls. Revisit if [device checks](development-log.md#123-screener-and-alert-forms) show obscured inputs or if longer quotes overlap adjacent values. Emulation is not device verification.

**In one sentence:** A ranking is a snapshot, a price has its own age, and an alert watches accepted events independently of both.

**Correction (CI #29):** A path-only listener could accept DEMO14 while waiting for DEMO26. Match origin, path and symbol in the URL, then assert status, source and symbol independently. Filtering by response content could hide an incorrect payload. One extra local request forces the competing response without sleeps. The [replay and timing sample](development-log.md#123-screener-and-alert-forms) do not establish the runner’s event order or timeout cause. Collect runner timings if the suite reaches its limit again.

**In one sentence:** Select the request by URL and test the response by value.

**Correction (CI #30):** The global deadline expired without an individual assertion failure. Use the [Playwright clock](https://playwright.dev/docs/clock) (1.66.0) after verifying the connected state and hidden retry action. Advancing past five seconds exercises the real silence check but not continuous scheduling. Keep Burst on real timers: replaying every timer gave mixed results on WebKit. Check active focus and computed outline together after each Tab, retaining strict role/name resolution. Do not shorten the paint sample or mock the server abort. [Local timings](development-log.md#123-screener-and-alert-forms) cannot predict the runner; collect per-test CI durations if the budget remains tight.

**In one sentence:** A faster silence test still has to show the transition from connected to recovery offered.

## 12.2 Cards and charts

Variable captions used to push both actions below the card. Keep the existing keyboard order: the watchlist button comes first, followed by the pair as a [Next link](https://nextjs.org/docs/app/api-reference/components/link) with prefetch disabled. A whole-card link would compete with the button. The replay benchmark has no navigation target, so it renders a plain heading. Its workload is unchanged, but the rendered component changed; do not compare timings across revisions without a new baseline.

Use [container queries](https://tailwindcss.com/docs/responsive-design) and minimum space rather than a fixed card height. Long names and values may take another line. Transport belongs in the shared header; the footer distinguishes snapshots from feed observations and shows age or uncertainty. Keep candle history and session samples labeled separately. Static placeholders avoid continuous motion. Keep SVG on the overview and the asynchronous detail chart with an [automatic axis width](https://recharts.github.io/en-US/api/YAxis/). A wider scale leaves less room for the line, so retain the text summary and latest values.

Local versions: Next 16.5.2, Tailwind 4.3.5, Recharts 3.8.0. Revisit if [local checks](development-log.md#122-cards-and-charts) show clipped labels, lost focus or chart code arriving before navigation.

**In one sentence:** Keep actions in a predictable place while letting the data and its caveats wrap.

## 13.3 Contextual alerts

The screener and detail used to leave pair selection to a long list. Share a single [imperative handle](https://react.dev/reference/react/useImperativeHandle) scoped to the current source. It selects a covered trading pair and focuses the threshold in the existing form. It does not create a rule, set a reference, request permission or subscribe to another feed. Keep the native quote unit, positive decimal validation and existing inclusive evaluator. Demo never sends a system notification.

Reuse [market search](#132-market-search) with a controlled [native select](https://react.dev/reference/react-dom/components/select) instead of a custom combobox. Partial or absent matches clear the selected ID until the user chooses an option. A full normalized symbol can select its exact match. Native controls cost another tab stop but keep platform keyboard and touch behavior. Revisit if assistive technology testing finds barriers or larger catalogs make filtering slow.

React 19.3.1: [keep the editor mounted](https://react.dev/learn/preserving-and-resetting-state) across demo profile and seed changes. A missing pair blocks submission without erasing the draft. Only the current session's prepared scenario can run. Ask before replacing user edits; test both responses with [Playwright dialogs](https://playwright.dev/docs/dialogs). Drafts are local to the current page session, not persisted across reloads or source changes. See [local evidence](development-log.md#133-contextual-alerts).

**In one sentence:** Preserve the draft across market navigation, but never carry a prepared crossing into a new feed session.

## 13.2 Market search

The old substring filter followed by alphabetical sorting put BNSOLUSDT ahead of an exact SOLUSDT query. Ignore case, whitespace, slash, hyphen, underscore and dot without deleting other characters. Rank exact symbol, exact base, symbol prefix and substring, breaking ties by symbol code units. Empty queries keep natural pair order by default. Keep [deferred rendering](https://react.dev/reference/react/useDeferredValue) in React 19.3.1. Leave [TanStack Table sorting](https://tanstack.com/table/v8/docs/guide/sorting) empty for ranked results; explicit Pair, Price or 24h change takes priority. `sort=pair` now survives sharing, and legacy `dir=desc` alone still means descending pair order. **Use relevance** clears the column choice and returns focus to search. No tick changes the ranking snapshot.

Prefer a local comparator over fuzzy search: predictable ties at the cost of sorting matched rows, without typo correction. Retain Table 8.21.3 and Virtual 3.13.12. When the focused row unmounts, return focus to the sticky Pair button without scrolling. [Local evidence](development-log.md#132-market-search) measures filtering, not browser latency. Revisit if larger catalogs regress keyboard navigation or interaction time.

**In one sentence:** Search supplies the default order, not a replacement for a user's explicit choice.

## 13.1 Catalog watchlist

Correction to milestone 4: the old store rejected more than six IDs and discarded anything outside the highlights during hydration. The first six server entries also changed with catalog order. Keep one Zustand 5.1.0 store per source above dashboard and detail. Use [persist](https://zustand.docs.pmnd.rs/reference/middlewares/persist) with manual post-mount hydration, version 2 and [Zod](https://zod.dev/basics) 4.6.7 validation. Migrate v1 in insertion order, keeping unique valid symbols independently of availability. A missing pair occupies its saved slot and can be removed. Storage failure leaves an in-memory selection and a warning. A syntactically valid but unknown live symbol cannot be distinguished from a delisting without a reliable catalog.

Use BTC, ETH, BNB, SOL, XRP and ADA against USDT when trading, filling gaps in symbol order. These are editorial picks, not rankings or saved preferences. Demo keeps its seeded highlights. Prefer explicit pages to infinite scroll: one extra action keeps at most six mounted cards, with observed samples only for tracked keys. Leaving a page drops its local sample buffers. Keep TanStack Query 5.90.21 [cancellation](https://tanstack.com/query/v5/docs/framework/react/guides/query-cancellation), cache and the [11.4 budget](#114-price-age-and-history). A newly visited page may need fresh reads; this is not a global rate limit on user navigation. Revisit with measured paging friction and request volume before increasing the window.

**In one sentence:** Save the ordered list independently of what is available and subscribe only the current cards to history.

## 12.1 Market navigation

The previous home put diagnostics, simulation and alerts between the market cards and the screener. Appearance was last. Keep one market shell around the current route: the server still reads the theme and supplies route content, while the existing session supplies connection state. Do not mirror the feed in another store. Show source and transport separately from the age of individual prices. Only offer a source switch when permitted. Explain that switching opens the dashboard with a different watchlist and alerts. Keep the full navigation on source change to reapply the server policy.

Use real section links rather than a drawer, modal or separate diagnostics route. Headings accept fragment focus without adding tab stops. Shortcuts only target mounted sections. A wrapping header takes more space on mobile, but the user can reach the screener without traversing all cards. The [local comparison](development-log.md#121-structure-and-hierarchy) measures position, not task completion time. Revisit if the navigation grows, or more cards obscure the primary task. No synthetic market summary.

Integration points for milestone 13: keep `Market overview` and `Watchlist` together above the responsive card grid, `Search pairs` inside `Market screener`, and `Price alerts` in the supporting area. Preserve `#overview`, `#screener`, `#alerts-title`, `#health` and `#controls`. Use the section and panel spacing tokens and collapse unused areas. Do not reserve empty controls. The simulator and health share a column alongside alerts on wide demo screens.

Reviewed the Next [component composition](https://nextjs.org/docs/app/getting-started/server-and-client-components) and [fragment navigation](https://nextjs.org/docs/app/api-reference/components/link) guides (16.5.3 displayed; project 16.5.2), Tailwind [theme namespaces](https://tailwindcss.com/docs/theme) (4.3; project 4.3.5) and Playwright [touch actions](https://playwright.dev/docs/api/class-locator#locator-tap) (project 1.66.0). Validate the pinned build rather than relying on guide versions alone.

**Correction (CI #22):** A visible overview alone did not establish that the brand link had changed the fragment. Use Playwright 1.66.0 [URL assertions](https://playwright.dev/docs/api/class-pageassertions#page-assertions-to-have-url) alongside visibility, then check the pressed state, document theme, [browser cookie](https://playwright.dev/docs/api/class-browsercontext#browser-context-cookies) and server response on reload. This ties the test to the public fragment, but distinguishes navigation from selection and persistence failures. Review these signals if WebKit fails again rather than increasing timeouts or changing cookie handling without a reproduction.

**Correction (CI #23):** Selection passed but the context cookie was missing. The earlier Cookie Store fallback handled exceptions, not silent rejection. Use one host-only [document cookie](https://html.spec.whatwg.org/multipage/dom.html#dom-document-cookie) on explicit selection with path `/`, SameSite=Lax, a one-year maximum age and Secure on HTTPS. Read back the exact pair; a mismatch or exception leaves the visual preference active with a warning. The synchronous cost is limited to deliberate theme changes. Avoid competing writes through the [asynchronous API](https://cookiestore.spec.whatwg.org/). Readback alone cannot prove delivery. Keep both cookie assertions mandatory using [Playwright soft assertions](https://playwright.dev/docs/test-assertions#soft-assertions) so the reload can also check the server-rendered root. Revisit if these signals diverge. The simulated failure does not identify the Ubuntu cause.

**In one sentence:** Verify the preference separately from the visual change and confirm it survives a server render.

**In one sentence:** Prioritize prices and search without creating another session or hiding the controls needed to recover from a failure.

## 11.4 Price age and history

Show the validated dashboard snapshot on direct detail entry when present. Keep the same reserved section height across hydration and the chart's 18rem slot. Do not fetch candle histories or render the screener on the server: neither is needed to show that price. This adds a local decode, not another request. A missing pair stays unavailable. Review if [first-paint measurements](development-log.md#114-freshness-and-traffic) show that decoding or layout shifts become material.

The live SSR snapshot has unknown age. The uncached snapshot route reports zero cache residence, not zero event age. Reconciliation adds request duration through body parsing and rejects invalid ages, stale responses and revised pairs. It cannot supply a tick timestamp. Use the last eligible miniTicker's receipt and calibrated event bound for aggregate freshness, rather than receipt alone. Per-pair stamps can be older. Label seconds as time since receipt; lost continuity can invalidate a price immediately. Keep the existing live 3 s freshness and 5 s silence bounds, independent candle subscription and alert rules. Revisit only with authorized representative data.

TanStack Query 5.90.21: retain the board-local cache by source, symbol, interval and limit. Allow six mounted cards per tab for 13.1, at most six initial reads and one periodic read per successful visible key per minute (up to 60 contiguous candles each). Offset enablement by 200 ms per slot on mount and return, not a catch-up loop. This can delay the sixth chart by one second; timers are not a hard network rate limiter. No automatic focus retry after error, even on 429. Keep the previous graph with a warning or fall back to observed samples. Failed keys require eviction (two minutes inactive) or a new board to try again. No cross-tab pooling. Revisit before raising the budget or introducing explicit recovery. Detail has a separate window and cache, 30 s staleness and immediate inactive eviction. Treat the initial pending dial as generation one for history only, without collapsing subsequent reconnects.

**In one sentence:** Use the snapshot for first paint, accepted ticks for freshness and a bounded visible window for history.

## 11.3 document policy

The previous matcher missed generic HTML errors. Apply the nonce policy to unknown paths, including unknown API paths, rather than maintaining a page allowlist. Exclude framework static assets, the image optimizer, the app icon and the two known data handlers. This costs additional proxy work on unmatched paths and OG requests. Keep the request and response policies aligned; do not weaken scripts. In production allow same-origin stylesheets and deny inline style attributes. Replace the framework's inline-styled 404 with utility classes rather than making a global exception. Development keeps its existing tooling exceptions.

Only the explicit intercepted demo request on the local test host can add the loopback socket. Hosted and live requests cannot opt in. The [local measurements](development-log.md#113-policy-checks) cover Next 16.5.2, not provider-generated error documents. Recheck after framework, route, theme or chart changes. References: [Next CSP](https://nextjs.org/docs/app/guides/content-security-policy), [Proxy](https://nextjs.org/docs/app/api-reference/file-conventions/proxy) and [not-found](https://nextjs.org/docs/app/api-reference/file-conventions/not-found).

**In one sentence:** Prefer a compatible error page to a site-wide style exception.

## 11.2b demo isolation

Browser interception misses server rendering, and a caught request failure can leave a working page. Use a fresh local Next process for each simulated production case. Only the Playwright child environment loads the [guard](../e2e/network-guard.cjs) via Node `--import`. Each preloaded process or thread writes synchronous, separately tagged control and attempt records. Playwright installs fetch and WebSocket checks before page scripts, with context routing as a second barrier. A separate live snapshot control must record one denied request despite the route returning 503.

The extra starts and two worker ports buy independent counters without application instrumentation. This covers the current dynamic Node routes and browser transports, not arbitrary network libraries, uninstrumented builds or remote infrastructure. Revisit if market hosts, runtimes, static generation or workers change. See [local results](development-log.md#112b-isolation-checks). The [live decision](live-data.md) is unchanged.

**In one sentence:** A zero count means something only after a known attempt is detected and blocked.

## 11.2a live data and release authority

Earlier notes mixed network reachability, owner approval and production state. Retain the December 19 owner decision for the existing dashboard and keep [source, evidence and contingency](live-data.md) together. Inferring clearance from a public endpoint or a deployment flag would miss regional and usage limits. The cost is a separate release check; demo also suspends live alert coverage when required. Current runtime region and aliases remain unverified. Revisit on changes to terms, audience, data flow or region.

**In one sentence:** A working feed proves connectivity, not the scope of a release.

## 11.1 documentation split

The README mixed current setup with old failures, later corrections and experiment tables. Keep setup and a short decision summary in the [README](../README.md), rationale here and reproducible runs in the [development log](development-log.md#111-baseline). A single chronological README avoids cross-file navigation but makes superseded claims look current. The split costs an extra link to maintain; revisit if readers cannot trace a decision to its run. Historical records are not fresh checks of production.

**In one sentence:** Keep the reason for a choice close to the evidence without treating a past result as today's state.

## Decisions: milestone 10 - Final evidence and live selector

**Correction (2026-12-19):** The owner subsequently confirmed redistribution requirements were met. Production at `d08ff6b` served Binance snapshots and live prices. Earlier notes about pending activation describe previous checks. The following card change is local only.

**Correction (2026-12-21):** The local-only description above predates publication in `45492ee`. See the [baseline](development-log.md#111-baseline) for the later production observation and CI result.

**Quiet pairs.** In one roughly 17-second production session BTC had 14 observations, NEO zero and QTUM one. A session-only line needs two. Live cards now request up to 60 contiguous one-minute Binance closes through the validated Details loader. The last close is provisional. TanStack Query caches by pair and window for the board, with one minute of freshness and two minutes of inactive retention. Up to six displayed cards refresh once per minute in the foreground, not on each tick. An initial failure or gap falls back to labeled session samples. A failed refresh retains the chart with a warning and stops periodic requests until recovery, e.g. refocus after staleness. Revisit if request cost or chart lag becomes significant. No additional streams, invented points or changes to alert inputs. Demo stays session-only.

**In one sentence:** A quiet pair can show real minute history without claiming a fresh price update.

**Correction - automatic detail chart and hosted source selection (2026-12-19).** Opening Details now requests the asynchronous chart module without a second click. The home page still does not request it. The text summary, source caption, keyboard toggle and retry remain available. This trades a larger detail load for immediate chart discovery; revisit if measured detail responsiveness regresses. The historical E4 comparison retains click-to-open in its disposable copy only; the normal chart probe now measures reopening, not a cold click. Neither full benchmark was rerun. Production requires both PULSE_MODE=live and documented redistribution clearance (PULSE_REDISTRIBUTION_APPROVED=true); the latter is not configured. The protected preview stays separate. Revisit public activation only after rights and regional access are verified.

**Correction (2026-12-21):** See the owner confirmation above for the subsequent production decision.

**In one sentence:** Load the chart on entry to Details, not on the dashboard or after an extra click.

**Mode selector - correction after 82c84d2.** The earlier live selector used an incompatible demo resnapshot and the full exchangeInfo response exceeded the 4,000,000-character guard before local filtering (18,259,016 characters in one probe). Instead of relaxing the guard, use symbolStatus=TRADING with showPermissionSets=false for the catalog (2,638,654 characters) and type=MINI for tickers (389,426). The server validates active USDT markets, seeds display-only prices and bounds startup to five seconds. A failed bootstrap shows retry and demo controls, not a simulated live session. The browser checks Binance time to bound event age and shares a combined socket across views. Only accepted miniTickers feed alerts. Klines use a separate direct REST history request and the same socket. The 3 s freshness and 5 s silence thresholds remain provisional, not a field calibration. Public live remains blocked pending permission and deployment-region validation. No new dependencies.

**Correction (2026-12-21):** The pending permission statement describes that earlier revision. See the [subsequent approval and deployment evidence](development-log.md#111-baseline).

**In one sentence:** The server decides the data source; the client renders the same components regardless.

**E1 final review.** The three-policy equivalence replay (`item`, `message`, `frame`) passes on `calm`, `proxy` and `burst` profiles after all milestones. The decision to keep `message` publication remains: no reproducible processing advantage from `frame` on the priority synthetic proxy, delayed p95 latency and insufficient evidence to justify the scheduling complexity. The previous card-level E1 measurements from milestone 4 and engine-only measurements from checkpoint 2.6 are unchanged and documented above. No new E1 card measurements were taken because the card rendering path and selector strategy are identical to milestone 4; repeating would not produce independent evidence.

**In one sentence:** Message publication still wins on balance; frame deferred complexity without reliable savings.

## Decisions: milestone 9 - Production readiness and observability

**Correction (2026-12-21):** The browser probe below only established access from that machine at that time, not regional eligibility or server access. The [owner decision](live-data.md#decision-and-scope) supersedes the earlier pending status.

**Binance probe.** From `about:blank` in Chrome on the development machine, `fetch('https://data-api.binance.vision/api/v3/ping')` returned HTTP 200 and `new WebSocket('wss://data-stream.binance.vision/stream?streams=!miniTicker@arr')` fired `onopen`. The region does not block Binance public market endpoints. Live mode is technically reachable but **not activated**: an independent LLM-assisted review of the Binance Terms of Use, Vision data terms and API documentation found no explicit authorization or prohibition for displaying public market data on a free non-commercial dashboard. The US appears on the prohibited countries list for Binance services, though the `.vision` endpoints respond from US IPs. The scope of the CC BY-NC-SA 4.0 Vision dataset license over the API endpoints is unresolved (GitHub issue #502 unanswered). Without a clear affirmative, the project rules require demo-only delivery. The live adapter, CSP and flag are ready; activation requires confirmed terms or an official response.

**In one sentence:** The network path works; the legal path is unverified.

**CSP hardened.** The proxy now reads `PULSE_MODE` (default `demo`). Demo `connect-src` allows only `'self'`. Live mode would add `wss://data-stream.binance.vision` and `https://data-api.binance.vision`. Test mode adds the loopback WebSocket. Development adds `ws://localhost:*` and `'unsafe-eval'`. All other directives unchanged: no `unsafe-eval` in production, per-request nonce, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`. Verified on the deployed demo with Playwright: CSP present, no Binance endpoints, nonce rotated.

**In one sentence:** The browser cannot reach Binance unless the server operator explicitly opts in.

**Deploy.** Vercel project linked to `lucaasmgva/pulse`, auto-deploy on push to `main`. Node engine relaxed to `>=26.14.0` for hosted runtimes (local `.node-version` stays at 26.14.0). `PULSE_ORIGIN` set to `https://pulse-lyart-ten.vercel.app` for absolute OG image links. No `PULSE_E2E`, no `PULSE_MODE` override (defaults to demo), no API keys or secrets. Storybook, benchmarks and test fixtures are excluded from the production bundle by Next.js. The deployed CSP was confirmed by automated Playwright checks against the public URL.

**In one sentence:** The demo deploys from the same branch without secrets or live data.

**Sentry and telemetry.** Not activated. Sentry requires a production authorization, DSN and ingest endpoint in the CSP. To enable in the future: install `@sentry/nextjs`, configure with `SENTRY_DSN` environment variable, add the ingest origin to `connect-src` in the CSP proxy. Next.js telemetry is disabled via `NEXT_TELEMETRY_DISABLED=1` in CI and local scripts. No analytics, tracking or external monitoring is configured. Feed Health provides local diagnostics independent of any external service. Activation requires: (1) your authorization, (2) a Sentry account and project, (3) the DSN set in Vercel environment variables.

**In one sentence:** Observability is local-only until an external service is authorized.

**Pending items.** Binance terms and redistribution rights ambiguous (documented above). Live mode not activated in the public demo. Field performance metrics (INP, real-user CLS) require traffic and consent. No Sentry, no analytics, no background monitoring. Correction: the earlier WebKit `document.cookie` fallback was replaced by [verified theme writes](#121-market-navigation) after CI #23.

**Correction (2026-12-21):** The milestone 10 owner confirmation supersedes the pending status for live redistribution. See the [baseline](development-log.md#111-baseline).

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

**Storage and delivery.** Zustand persist v1 separates demo and live keys from watchlist and market state. Restore after mount, validate the catalog, mode, IDs, quote, decimals and recorded trigger with Zod; discard invalid sets with a warning. **Correction:** See [18.1](#181-alert-recovery) for the current write guard and suspension policy. Storage failures fall back to memory. Save configuration and terminal records rather than prices or transient sides. Restore triggered records silently and all other rules as pending. Burst-only pairs retain configuration without coverage in Calm. No cross-tab coordination or guaranteed background monitoring; missed crossings cannot be reconstructed.

The demo never requests permission or sends OS notifications. Only the intercepted adapter exercises the live delivery path: explicit button, secure visible page, supported API and current grant. Browser tests substitute the API and loopback socket. Real delivery and live access are not verified. Use native controls and existing Zod 4.6.7 / Zustand 5.1.0; no new dependencies. USD/BRL deferred until a current verified conversion source exists. Never convert alert thresholds for evaluation.

**In one sentence:** Remember the user's configuration and observed triggers, not a stale market reference or a permission grant.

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

**Keep on demand.** It defers 344946 bytes (24.6%) without reducing the eventual total. Window changes met 200 ms and lazy frame p95 stayed under 25 ms at 60 Hz. First open missed 200 ms in all Burst runs, including immediate loading. One immediate run missed the frame target. Separate module evaluation, first layout and rendering before attributing cost. Do not infer that preloading or a different chart library solves it.

**Correction (2026-12-21):** This was the original click-to-open choice. See the [E4 record](development-log.md#e1-review-and-e4---when-to-load-the-chart) and the milestone 10 change to automatic loading on detail entry.

**In one sentence:** Defer chart code for readers who only need the summary, but report first-open cost separately from interaction after warmup.

## Decisions: milestone 5 - Market screener

```text
Active demo catalog + explicit ranking snapshot -> deferred search -> Table -> Virtual
Shared message store + sampled arrival age ------------------------> mounted rows
Native history <-> q, move, sort, dir (not prices, seed or demo profile)
```

**Stable rankings.** After hydration use the active session catalog, not just the six watchlist keys or the changing ticker subset. Retain one arrival stamp per pair, not a chart per row. The 200 ms health sampler supplies local ages; snapshot freshness is uncertain, gaps mark old values stale and an isolated quiet pair is not a socket failure. Prices and signed 24h changes update independently of ranking. No volume comparison or cross-currency conversion; the demo is USDT only. Revisit price sorting before adding heterogeneous quotes.

Use `/?q=demo2&sort=price&dir=desc` or `?move=up` (also `down`). The first search edit pushes history; subsequent edits replace it until blur. Invalid or duplicate settings revert to defaults. Reload and history navigation restore criteria against current data, not past prices. Movement membership and order are captured on activation, history restoration, sort, movement selection or **Refresh rankings**, not every tick. Search only narrows this set. A gainer may now show a loss. On a column button press Enter to sort or use arrows up/down, Page Up/Down and Home/End to scroll. Stable symbol keys, sticky controls and logical row indices avoid focusing recycled cells. Horizontal scrolling exposes all columns on narrow screens.

**Correction (13.2):** Search now also ranks matches when no explicit column is selected. See [market search](#132-market-search).

**In one sentence:** The catalog determines which pairs exist; the feed changes their values, not their position under the reader.

**Rendering.** Pinned `@tanstack/react-table` 8.21.3 and `@tanstack/react-virtual` 3.13.12. Lockfile adds only these and their matching core packages. Reviewed the [Table v8 guide](https://tanstack.com/table/v8/docs/guide/virtualization), [Virtual v3 API](https://tanstack.com/virtual/v3/docs/api/virtualizer), [deferred rendering](https://react.dev/reference/react/useDeferredValue) and [Next history integration](https://nextjs.org/docs/app/getting-started/linking-and-navigating). Keep compiler memoization off locally for the two mutable table/virtualizer consumers. Row height is estimated at 48 px with four overscan rows; revisit for wrapping content. No Worker or alternative scheduler: filtering, ranking capture and sorting still depend on catalog size.

See the [E3 measurements](development-log.md#e3---conventional-vs-virtual-table).

**Keep virtualization.** Burst reduced median table descendants by 95% (target at least 70%). Virtual trials stayed within the predeclared 200 ms interaction and 25 ms frame p95 hypotheses. Full Burst missed the latter once. Calm interaction worsened, including a 134.4 ms outlier; no cause established. Recheck small catalogs if this recurs. Retain those budgets for visible chart testing at 60 Hz, recalibrate for display variation and check sustained heap growth after warmup separately. These short runs do not measure heap, chart cost or field responsiveness.

**In one sentence:** Virtualization reduced mounted work under bursts but did not make sorting constant-time or every interaction faster.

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

See the [E1 and E2 measurements](development-log.md#e1-and-e2---protocol-and-recovery).

**Keep message.** The priority proxy required at least 20% reproducible processing savings, no more than 20 ms extra p95 and no relevant regression. Frame saved 8.7% by median cost, cleared 20% in only one paired round and added 15.2 ms to median p95. Burst saved 39.6% by median cost but results varied widely, with higher median frame interval p95. Review at milestones 6 and 10.

**In one sentence:** Waiting for a frame did not reliably improve the priority workload and delayed published prices.

**Keep granular selectors.** They reduced median render calls without changing copied slots. They did not improve every metric: burst median interaction p95 was 37.7 vs 29.6 ms broad, processing 188.9 vs 175.5 ms and one frame p95 reached 29.4 ms. Recheck under full dashboard load before claiming responsiveness gains.

**In one sentence:** Selecting the pair reduces unrelated work, but fewer renders alone do not prove a faster interface.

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

## Decisions: checkpoint 2.6 - E1 engine only

**Keep `message` provisionally.** Before measuring, we required a reproducible 20% reduction in processing including selection on the priority synthetic proxy, at most 20 ms added p95 latency and no material regression. `frame` saved 8.7% comparing median costs (50.6 to 46.2 ms per 30 s); it met the cost threshold in only two of five paired rounds and cost more in three. Median p95 rose by 17.3 ms. Both published exactly 30 times. Under burst, `frame` cut median publications from 150 to 53 but saved only 4.6% of median processing time and added 11.9 ms to median p95. Fewer publications alone do not justify scheduling complexity. `item` is diagnostic only. Revisit with real cards at milestone 4, holding selector scope fixed.

**In one sentence:** A frame can merge repeated keys across packets, but waiting for it did not reliably pay for itself on the expected synthetic workload.

## Decisions: checkpoint 2.5

```text
Local simulator -> market ingestion -> session counters + arrival age -> Feed health
Playwright only -> intercepted native socket -> live controller health -> same view
```

**Demo controls.** Calm and Burst replay 60-second sequences, starting with seed 42. Selecting another profile or the next seed restarts the session. Disconnect interrupts coverage immediately; reconnect waits for a valid price. Simulate silence withholds messages without disconnecting. Send invalid data feeds malformed JSON through the normal parser. Accepted items and invalid messages are cumulative session counts, not rates, renders or publications. The last valid arrival is shown in UTC; age uses the local monotonic clock.

**Correction — scheduling and gaps.** A 500 ms main-thread stall in Calm produced a 559 ms delivery interval and removed a chart cursor under the former 300 ms silence rule. This did not reproduce the reported Tab failure. [Demo](../src/features/feed/diagnostic-session.ts) now checks silence on arrival and at 200 ms health samples. Both profiles interrupt after **more than 3,000 ms** without a valid price. This allows 15 nominal Calm periods for scheduling delays but delays detection of genuine silence. Price eligibility and the age of a reference for a new rule remain capped at 300 ms in Calm and 3,000 ms in Burst. Live is unchanged.

After a real gap, start a new series and use the first fresh price as a reference, never as evidence of an unseen crossing. Recorded triggers survive. [Controlled tests](../src/features/feed/diagnostic-session.test.ts) cover 2,999, 3,000 and 3,001 ms, prolonged silence, disconnect and a subsequent observed crossing. Revisit the tolerance if simulator cadence changes.

**In one sentence:** The controls change the input to the market pipeline rather than setting a status label.

**Test isolation.** Rather than rely on public endpoints, the server requires both `PULSE_E2E=1` and a test header to select the WebSocket scenario. Do not set this flag on deployed servers. Playwright installs `routeWebSocket` before navigation, answers the subscription check, sends synthetic data and closes the socket. The real adapter uses a loopback dial target in this scenario; the mock responses live in the test, not the app. The default demo opens no socket. No REST fixture is needed yet. Revisit server fixtures when adding server-side market reads.

**In one sentence:** Separate tests demonstrate simulator recovery and socket reconnection without depending on exchange access.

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

## Decisions: milestone 1

**First paint.** Render the validated cookie on the server and let CSS resolve System. Unlike a local-storage bootstrap this needs no inline theme script or hydration suppression. The route is dynamic; revisit if static caching becomes important. Cookie Store needs a compatible secure context (localhost works); on write failure the current view still changes and reports temporary use. This is not a complete CSP policy.

**In one sentence:** The server and browser start from the same choice without waiting for hydration.

**UI and compiler.** Next 16.5.2 App Router, React/DOM 19.3.1, TypeScript 7.0.2, official React Compiler plugin 1.0.0 and Tailwind 4.3.5. Use one CSS token registry rather than a parallel JS theme. Reviewed `pnpm dlx shadcn@4.24.1 add card button --view`; adapted only Card and Button. The dry run proposed an unexpected `cn` package; approved local `clsx` + `tailwind-merge` helper instead. Recheck generated imports on upgrades. No feed libraries before a feed exists; domain tests start at 2.1, browser automation with accessibility checks at 2.5.

**In one sentence:** Ship only controls in use and verify compiler output rather than assuming a flag works.

**Supply chain.** Exact versions and a two-document lockfile (17 toolchain and 225 project package entries, SHA-512 integrity). Reviewed platform binaries, Radix packages, both PostCSS versions and registry sources. Keep pnpm's 1,440-minute default explicit and strict for direct and transitive packages, reject missing timestamps and recheck frozen locks (`trustLockfile: false`). This can delay patches. For the approved security release only, exempted `next`, `@next/env` and the eight listed SWC binaries at exactly 16.5.2 rather than disabling checks or downgrading. An isolated frozen install without exceptions rejected the young entries (exit 1). Remove the list after 2026-12-16 18:55:02 UTC once all qualify and rerun frozen install. No automatic exception for future versions.

**In one sentence:** Make the urgent security fix reproducible without relaxing the policy for unrelated packages.

## What the benchmarks changed

| Experiment                                        | Sample                 | Result and limit                                                                                                        |
| ------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| [E1 · Publication](bench-14-2.md#engine)          | 5 trials per condition | Proxy engine median: 56.2 ms per run for message vs 65.7 ms for frame. Keep message.                                    |
| [E2 · Subscriptions](bench-14-2.md#subscriptions) | 5 per condition        | Narrow subscriptions cut median proxy renders from 180 to 58, without a consistent interaction win.                     |
| [E3 · Screener](bench-14-2.md#screen)             | 5 per condition        | Virtualization cut Burst DOM descendants from 3,315 to 150. Calm interactions did not improve in the original workload. |
| [E4 · Chart entry](bench-14-3.md#automatic-chart) | 40 navigations         | 32 exceeded 200 ms from link activation to observed frame. This includes navigation, not just chart rendering.          |

These are lab results for the linked builds, not field metrics or measurements of the current deployment.

## Interpreting release evidence

The [checks badge](https://github.com/lucaasmgva/pulse/actions/workflows/ci.yml) can refer to a different revision than a local build or the public site. Compare the local tree, workflow SHA and deployment separately after publication. [Acceptance matrix](release-readiness.md#187-acceptance-matrix) · [Deployment checks](release-readiness.md#187-external-evidence) · [Archived decisions](#archived-readme-decisions)

## Archived README decisions

**18.6 · Keyboard continuity.** Returning from a search could leave focus on the page body. Restore the mounted row after virtual layout, otherwise use search; a normal card return targets the overview. A focused retry hands off to its figure rather than activating the cursor. Recheck after navigation or virtualization changes. [Local evidence and manual checks](testing.md#186-stability-and-accessibility).

**In one sentence:** Keep keyboard users near the content they just recovered without moving focus on every price update.

**18.5 · Entry performance.** The earlier mobile shift did not recur in [paired local runs](testing.md#185-entry-and-interaction). Keep the chart and book table out of Home. Shared scripts still exceed review budgets, but another split could slow opening. Revisit with an isolated byte and keyboard comparison.

**In one sentence:** Measure when the chart appears, when the keyboard works and how quickly a key changes it separately.

**18.4 · Exact detail prices.** Exchange padding pushed totals below amounts. Group thousands and remove redundant fractional zeros instead of rounding to a fixed precision. The [local BTC fixture](decisions.md#184-exact-detail-prices-and-compact-depth) shrank from 1,220 to 780 px at 390 and 1440 px. Long values still wrap. Recheck column widths if the font changes.

**In one sentence:** Show all significant digits and use the space saved by removing padding for cumulative amounts.

**18.3 · History recovery.** A failed chart used to need eviction or a new board. **Retry history** lets you try once without leaving the card. Keep the previous curve marked unavailable for refresh, or show labeled session samples. Manual recovery avoids automatic retry bursts but requires a click after a provider pause. [Limits and tests](decisions.md#183-history-recovery). Revisit before increasing the six-card budget.

**In one sentence:** A failed chart waits for you, then resumes its minute updates after success.

**18.2 · Quote source.** A card could say “snapshot” after paging back to a feed price. Publish the source with the quote instead of inferring it from chart length. After a gap, wait for two new observations rather than joining disconnected samples. [Regression cases](decisions.md#182-quote-source-and-gaps). Revisit if charts retain multiple segments.

**In one sentence:** A price can outlive its chart without changing where it came from.

**18.1 · Alert recovery.** One missing market could erase unrelated alerts on the next save. Keep suspended rules within the 50-alert limit instead of dropping them or resuming automatically. Review the pair and select **Resume** when it returns. [Recovery tests and limits](decisions.md#181-alert-recovery) cover reloads and stale tabs. Revisit coordination if simultaneous edits must be atomic.

In one sentence: A suspended rule keeps its settings but needs your approval and a fresh price before it can trigger again.

**Market gallery.** The collapsed section made light mode easy to miss. Show both themes under each market view, with desktop and mobile side by side. This makes the gallery longer, but readers can compare themes without opening another section. Revisit the layout if more views are added.

In one sentence: Each view shows the same demo in dark and light mode without an extra click.

**Home card navigation.** The pair name was a small target. Stretch its existing link over the card instead of adding a click handler or another tab stop. Keep the watchlist button and entire chart figure above the link. This preserves keyboard order and native link actions but makes quote text harder to select. Playwright checks mouse and touch targets; revisit stacking when adding controls.

In one sentence: Click the card to open the market, the star to save it, or the chart to inspect prices.

**Detail navigation.** Live detail left shortcuts at the top on phones. Reuse the Home dock and safe-area spacing instead of adding route-specific CSS. Keep the low-height fallback and revisit it if shortcut labels grow. The 48 px SVG return link replaces a font-dependent arrow; its label is visible on wider screens and accessible at every width. Playwright covers touch, keyboard and resizing, not physical devices.

In one sentence: Market navigation follows available screen space, not the price source.

**17.8 · First paint.** Measure card content before paint rather than waiting for the first resize callback. One synchronous layout read avoids a full-width chart shrinking into two columns. Recheck [layout shifts and keyboard readiness](testing.md#178-integrated-review) when sizing changes.
**In one sentence:** Reserve space for the book before drawing the chart.

**17.7 · Local live depth.** [Partial Top 10](live-data.md#local-depth) shares the price socket instead of opening another connection. This bounds traffic but requires independent acknowledgements and freshness. Local fixtures exercise both modes. This first version was local only.

**In one sentence:** A fresh order book says nothing about the age of a trade.

**17.7.1 · Production depth (off by default).** The owner confirmed coverage for public Top 10 display and approved rollout. Local fixtures test [separate server checks](live-data.md#production-depth) so depth can be withdrawn without disabling charts. Recheck coverage if the source, audience or regions change.
**In one sentence:** A working feed is not permission to publish it.

**Correction · CI #52.** The wide sidebar could briefly force 372 px into a 360 px viewport. Let CSS stack the panels before the tabs update rather than clipping content or delaying the check. Recheck the transition if the sidebar minimum or breakpoint changes.
**In one sentence:** The layout must fit before JavaScript finishes resizing it.

**17.6 · Demo detail.** [Chart and Order Book](decisions.md#176-demo-detail) share one layout. Use tabs below 1,056 content pixels rather than squeezing two panels together. Recheck that threshold if the controls or number formats change. Live depth remains out of scope.
**In one sentence:** Keep the history session, not a hidden chart, while reading simulated offers.

**17.5 · Order book panel.** The [isolated panel](decisions.md#175-order-book-panel) uses available width rather than viewport size to keep exact prices readable. Recheck the 400 px minimum for mirrored tables when integrating the sidebar.
**In one sentence:** Stack the sides when four columns would crowd the numbers.

**17.4 · Partial order book.** Use [whole Top 10 snapshots](decisions.md#174-partial-order-book) instead of reconstructing a full book. This bounds work but excludes deeper liquidity. The model and simulator are isolated; revisit the limit only if deeper coverage is required.
**In one sentence:** Each update replaces both sides so the spread never combines offers from different snapshots.

**17.3 · Chart type.** Switch between Line and Candles on the same history instead of opening a second feed. Narrow panels initially favor 24 candles for readability unless you picked a window. Review the cutoff if panel widths change. [Inspection checks](testing.md#173-chart-inspection).
**In one sentence:** Changing the view changes the drawing, not the data subscription.

**17.2 · Candle rendering.** A closing price cannot reconstruct the high or low. The [isolated SVG variant](decisions.md#172-ohlc-rendering) reuses the detail scales instead of introducing a second chart engine. Review narrow bodies at 120 candles before exposing a selector. The app still opens in Line.
**In one sentence:** A candle draws the four observed prices, not an estimate from the line.

**17.1 · Detail baseline.** A chart frame does not prove the cursor works. Keep the [E4 baseline and separate interaction checks](testing.md#171-detail-baseline) rather than timing a scripted screenshot. This costs a second pass but preserves comparable timings. Recheck when the detail layout or streams change.
**In one sentence:** Measure when the curve appears and separately verify that someone can inspect it.

**Market overview and chart inspection.** The logo alone did not identify the way back to the charts. Market overview links to the existing section. Hover, touch or focus a chart and use the arrow keys, Home, End or Escape. A shared cursor selects actual observations instead of interpolating prices or loading Recharts on the dashboard. This adds a tab stop per chart. Only detail candles have opening times; revisit card timestamps if their data contract changes. Browser tests cover chart navigation and the return from detail.
**In one sentence:** The cursor shows a recorded price, not an estimate between observations.

**16.4 · Stable mobile layout.** During hydration, shortcuts moved from the header to the bottom bar. A signed change could also wrap below the price on the next tick. Choose the bar position by route and mode, but expose only available destinations. Narrow cards reserve space for the change and snapshot metadata instead of hiding either. This costs some vertical space. The 360px browser regression compares the second card before and after hydration. Recheck if destinations, quote formats or labels change. [Local measurements and limits](testing.md#164-layout-check). **In one sentence:** The first live update should change the quote, not move the next market.

**16.3 · Correction to 16.2.6.** Equal card size should not imply a shared asset color. Watchlist now preserves the overview tone by symbol and uses canonical detail links. The previous fixture repeated one series; the regression compares distinct curves across reversed favorites. The screener keeps its 48px virtual rows and horizontal scroll instead of duplicating mobile rows or fetching per-row histories. Signed movement badges and grouped controls separate live values from ranking controls. Alert fields adapt to panel width, not viewport width. Revisit row measurement if content needs wrapping; real mobile keyboard behavior still needs device verification. **In one sentence:** Favorites share a layout, not a price series or an accent.

**16.2.6 · Correction to 16.2.5.** Position implied a ranking among favorites. Watchlist now gives every available pair the featured style and detail role in an equal-sized grid. This takes more vertical space than compact cards but reuses their components and six-history budget. The overview keeps its hierarchy. Browser checks cover a second favorite, reload and returning to all pairs. Revisit density if the page size changes. **In one sentence:** Favorites share one visual priority without changing editorial highlights.

**16.2.5 · Correction to 16.2.4.** The detail heading still used the asset palette even when its chart was featured. Both the initial snapshot and the active detail now set one shared tone on the section. A BTC override would break reordered watchlists. The browser regression checks promotion, reload, demotion and direct links. Revisit inheritance if the heading moves outside the section. **In one sentence:** The monogram and chart follow the same card role, not a fixed ticker.

**16.2.4 · Correction to 16.2.3.** Making every detail blue lost the connection to secondary cards. Detail now uses the same palette as the board. Direct links follow the default highlights. Only when a card changes roles does its link carry `?chart=featured` or `?chart=secondary`, so a reload keeps the color without storing watchlist contents or accepting arbitrary CSS. Revisit this if the board adds more chart roles. **In one sentence:** The featured chart is blue; other charts keep their asset color across navigation.

**16.2.3 · Correction to 16.2.2.** The featured monogram now matches the blue chart, while the green Pulse link stays transparent even on the current page. Detail uses the same blue and fade. Rather than add another series, the SVG fill follows the line chart's scales and closes each continuous run separately. This keeps missing candles blank but requires checking alignment after changes to the scales or interpolation. **In one sentence:** The charts share a visual treatment, not a time window or a data source.

**16.2.2 · Correction to 16.2.1.** Tinting the entire first card competed with the price, and matching its chart to the monogram turned BTC history amber. The first card now uses the standard surface and a blue area chart. Secondary charts still follow the asset. Recheck the contrast in both themes if the surface changes. **In one sentence:** Blue identifies the featured chart, not the asset or its return.

**16.2.1 · Correction to the single-blue treatment below.** Each line now matches its asset monogram, even after reordering. Secondary fills appear only on small screens to keep the desktop grid legible. Colors can repeat, so the symbol identifies the pair. The detail groups both controls above the plot and moves the summary below it. Recheck first-screen visibility with long prices and warnings. **In one sentence:** Color links a line to its asset, not to a return measured over a different window.

**16.2 · Market prices and history.** A rising ticker can have a falling sparkline. The signed badge compares the rolling 24h prices, while the line shows only the labelled observations or minute candles. A single blue SVG avoids implying that both windows agree and keeps Recharts off the overview. The detail shows the latest candle’s exact OHLC separately from the market quote. The DifferentWindows story illustrates the distinction. Revisit the labels if the history source or window changes. In one sentence: the badge, line and candle describe different measurements.

**16.1 · Responsive overview.** Six equal panels pushed market search below the first desktop viewport. The overview now emphasizes the first visible pair in saved or editorial order and gives the sixth a full row on wide screens. CSS adapts one set of cards and shortcuts instead of mounting separate mobile and desktop trees. The 66rem table keeps the full width until the tools can fit beside it. Recheck this trade-off if the table columns or the six-card history budget change. Compare the [earlier layout](images/dashboard.png) with the [current overview](architecture.md#market-overview).

**In one sentence:** Change the space each pair gets, not which pairs receive data.

**CI · Playwright time budget.** [Run #41](https://github.com/lucaasmgva/pulse/actions/runs/51972590589) hit the shared 240-second limit after 155 passes, leaving seven tests unrun. Instead of raising the local timeout, CI runs Chromium, Firefox and WebKit sequentially, stopping at the first failure. Each invocation gets 240 seconds and restarts the test servers. The job still has a 15-minute limit. Recheck coverage when adding a project and review durations if a browser approaches its limit. **In one sentence:** A slow browser no longer consumes the next browser’s test budget.

The repository homepage now matches the address verified against the deployment and [browser smoke check](development-log.md#153-external-verification). Repeat both checks when the alias or revision changes. **In one sentence:** CI tests a commit; a browser checks what the public URL serves.

The chart now uses responsive sizing directly on `LineChart` rather than guessing its initial dimensions. [The regression test](development-log.md#153-external-verification) checks for sizing warnings and visible curves. Recheck both when changing the layout or upgrading Recharts.

Live prices cannot reliably demonstrate a crossing on cue. The [guided demo](release-readiness.md#guided-demo) uses a fixed seed instead. It shows how alerts work, not whether an exchange is reachable. Recheck the steps when controls or simulation defaults change.

Instead of mixing old deployment reports into setup instructions, this guide links to [dated evidence](development-log.md#151-documentation-and-demo-captures). Refresh the screenshots when the UI changes. [Decision history and alternatives](#decisions).

**In one sentence:** A price card can skip an intermediate update; an alert cannot.

**Historical deployment check:** 2026-12-26 UTC (provider clock), `6479317`. [Pulse](https://pulse-lyart-ten.vercel.app/) returned HTTP 200 in live mode. BTCUSDT streamed at both 1m and 5m, with chart sizing warnings during loading. The badge tracks main, not the served revision. [Earlier HTTP 500 and recovery](development-log.md#111-baseline) · [Local screenshots at 9372b47](development-log.md#151-documentation-and-demo-captures).

**Correction (18.7):** That check describes the December 26 deployment only. See the [dated alias and CI review](release-readiness.md#187-external-evidence) for the later observation.
