# Development log

## 15.3 External verification

**2026-12-26 UTC, provider and runner clocks (IDE date 2026-12-23).** [CI #39](https://github.com/lucaasmgva/pulse/actions/runs/51962814258) passed for `6479317337f5e28cfb93dc1b20914c1ad0ef3865`, matching local and remote main. The main badge returned HTTP 200 and passing. All 15 raw README/docs files matched Git byte for byte, including six images. Nine Markdown files passed UTF-8 checks; 157 local references, including 94 anchors, resolved. No local or origin tags were listed.

**Identity.** Vercel CLI 68.6.0 `vercel inspect pulse-lyart-ten.vercel.app --json` and a read-only deployment lookup (`GET /v13/deployments/{id}`) matched project `pulse`, repository `lucaasmgva/pulse`, main, the SHA above and production deployment `dpl_68N48Mi5qnvqAy9qJpqUv3m6BAi9` (READY, created 14:42:09 UTC). Configured region: `iad1`, not a per-request execution trace. The About hostname was absent from this deployment's aliases and did not resolve in the selected project context. It was not visited.

**Authorized smoke.** Windows, Playwright Chromium 160.0.8195.19, fresh 1280 × 800 en-US contexts, two passes on [the verified alias](https://pulse-lyart-ten.vercel.app/). Live feed, no seed. First pass: home HTTP 200, six server-rendered articles, Binance label, one market socket and miniTicker traffic. Open BTCUSDT, inspect 1m, switch to 5m and return to six cards. Both charts showed 120 candles. No HTTP failures or console errors observed. The initial candle age was unknown. The second pass waited for updates: both intervals reached Streaming with nonzero curve dimensions and kline frames. Both passes logged two chart size warnings (`width(-1)` and `height(-1)`). No persistent blank chart observed; root cause not established. No independent price reconciliation, server egress test or hosted alert actions.

**Local checks.** Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 build `jbSS425sLLmXF8YMKQ6nn`, Playwright 1.66.0. Frozen install, audit (clean, exit 0), typecheck, lint, Vitest 109/109, production and Storybook builds passed. `pnpm e2e --max-failures=1 --reporter=json` first hit the 240 s global timeout (115 passed, 47 WebKit cases unfinished). The isolated full rerun passed 162/162 in 229.6 s, 54 per engine, no skips or flakes. Same two workers and timeouts. Low free memory was observed after the timeout, not proven causal.

**Correction after the smoke.** The strengthened `detail shares` Playwright case reproduced the warning on the original Chromium build. Recharts 3.8.0 initialized `ResponsiveContainer` to -1 on both axes before measuring the percentage dimensions. Using responsive `LineChart` directly preserves the CSS sizing without a guessed starting size. The test checks chart warnings across mounting, keyboard hide/show and interval changes, plus visible curves at 1m and 5m.

**Post-fix local checks.** Same environment, build `2vROwDheFu08Wp7Twjz3x`: targeted test 3/3; full Playwright command above 162/162 in 196.5 s (54 per engine, no skips or flakes). Typecheck, lint, audit, Vitest 109/109 and both builds passed. The repository About description and homepage were updated. CI #39 and the production observations above refer to `6479317`, not the fix. See [release and rollback status](release-readiness.md#identity-and-version).

## 15.2 Release rehearsal

**Scope.** Local documentation on `4afe62038f37bd03f7cfa8d53d47cf8d0ccfd31b`. [CI #38](https://github.com/lucaasmgva/pulse/actions/runs/51449783752) passed on that exact base, not on these edits. Runner timestamp 2026-12-26 UTC (different from the IDE date). Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build `c6PsyD1huCotbjGQPImYi`, Playwright 1.66.0.

**Rehearsal.** One temporary Chromium 160.0.8195.19 run (`node pulse-152-4afe620-rehearsal.cjs` outside Git) took 3.23 s from initial navigation through resumed counter progress, excluding startup and narration. No browser page error, external request or socket observed. Local Next warned that metadata used a localhost fallback; this does not verify hosted metadata. For a manual replay, use [local setup](testing.md), `pnpm start -H 127.0.0.1 -p 31852` and the [guided steps](release-readiness.md#guided-demo) at `http://127.0.0.1:31852`. Fresh profile, 1280 × 800, en-US, reduced motion, Calm seed 42 then Burst. Favorite retained, 1m and 5m charts visible, one trigger at 101, final DEMO1 price 99, focus restored, counter resumed after reconnect. The 2:50 speaking plan is not a measured human run.

**Checks.** [Local commands](testing.md#local-checks): frozen install, audit clean (exit 0), typecheck, lint, Vitest 109/109, Next and Storybook builds passed. `pnpm e2e --max-failures=1 --reporter=json` with temporary output: 162/162 in 208.6 s, 54 per engine, two workers, no skips or flakes. No changes to the app or test limits. Tracked filename and targeted text checks found no matching private artifacts; not a full history audit.

**Resume:** M15.2 local review pending acceptance. Last accepted M15.1. [Risks, rollback and outstanding approvals](release-readiness.md#publication-and-rollback-checklist). Current production identity and source unverified. M15.3 not started.

## 15.1 Documentation and demo captures

Migration inventory against `9372b47`, continuing the [11.1 inventory](#documentation-inventory-and-outstanding-review) without extracting the old log again:

| Original README lines | Destination and treatment                                                                                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1–5, 137              | Replace milestone branding with the product and keep the disclaimer. Separate the [dated public result](#111-baseline) from local modes and deployment requirements.                                                                                    |
| 7–33                  | Keep the quick start in the README; move setup, browser prerequisites, CI and audit details to [testing](testing.md). Keep source restrictions with [live data](live-data.md).                                                                          |
| 35–55                 | Replace the misaligned text diagram with Mermaid and explain the server, browser and test boundaries in [architecture](architecture.md).                                                                                                                |
| 57–135                | Keep a short Decisions section; use the existing [decision records](decisions.md) and this log for rationale, CI corrections and historical evidence. Link directly to [E1–E3](bench-14-2.md) and [E4](bench-14-3.md) rather than copying trial tables. |

**Local evidence, 2026-12-23 UTC.** Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build `ChbiKv69GW5Nmxd_b7yZ4`, app `9372b47`. Six [demo captures](testing.md#capture-recipe) using Playwright 1.66.0 and Chromium 160.0.8195.19, Calm seed 42. The first overview lacked chart samples; the final capture waits for all six histories. The screener crop includes the table rather than just the heading. No new benchmark run or hosted smoke.

Frozen install, audit (clean, exit 0), typecheck, lint, Vitest 109/109, Next and Storybook builds passed. `pnpm e2e --max-failures=1 --reporter=json` with temporary output passed 162/162 in 191.8 s without flakes or skips. [CI #37](https://github.com/lucaasmgva/pulse/actions/runs/51435669105) passed for the base only. The 85-test milestone review and the 87-test [baseline](#111-baseline) are earlier samples, not competing counts for this revision.

**Resume:** M15.1, local documentation and screenshots on `9372b47`; last accepted M14.4. No remote checks for the new files. M15.2 awaits acceptance.

## 14.4 Stability and accessibility

**30-minute stability session.** Base `8d3f9ea`, production build, Chromium 160, headed, 1280 × 800, demo Calm seed 42, local loopback. Warmup: 5 min (10 samples discarded). Observation: 25 min, 46 samples with alternating forced-GC and natural collection, 24-action rotating schedule (burst, detail, home, calm, disconnect, hide in varied order). Start/end heap census via `HeapProfiler.takeHeapSnapshot`.

**Correction.** The [original session](../bench/stability-2026-12-23T17-04-41.jsonl) mixed natural and forced collections across routes. Withdraw the earlier no-growth and no-leak claims. The 11 home timeouts used a relative URL without a configured base URL; delayed load was not established. Visibility was synthetic. The [interrupted follow-up](../bench/stability-2026-12-23T18-36-04.jsonl) missed the final visible event and is excluded, not spliced into the new run. Waiting longer alone also failed in the two-tab test.

**Replacement, 2026-12-23 UTC.** `pnpm build`, `node bench/two-tabs.mjs`, `node bench/stability.mjs --smoke`, then `node bench/stability.mjs` sequentially on loopback. [Raw session](../bench/stability-2026-12-23T18-45-19.jsonl): application `b0239c3`, local runner + native helper SHA-256 in header, build `5BbDY-vw8B0fkfoQ0jXO6`, Windows 10.0.26300, i7-1355U, Node 26.14.0, pnpm 12.26.0, Playwright 1.66.0, headed Chromium 160.0.8195.19, 1280 × 800, demo seed 42. Total 1,802.6 s including censuses; 300 s Calm home warmup, 10 excluded samples; 1,501.8 s observation through final census. Six cycles of eight positions at 31.25 s targets; no navigation timeouts or captured page errors. Same time origin and one CDP document throughout. Absolute home URL. No concurrent test suite.

| Cycle position            | Forced GC heap MB (cycles 1 / 3 / 5) | Natural heap MB (2 / 4 / 6) |
| ------------------------- | ------------------------------------ | --------------------------- |
| Burst home                | 9.03 / 15.55 / 18.47                 | 18.21 / 17.71 / 21.35       |
| Burst detail              | 10.71 / 14.43 / 17.16                | 16.27 / 22.84 / 29.76       |
| Burst detail after resume | 11.67 / 15.29 / 18.10                | 38.08 / 29.67 / 19.87       |
| Burst return home         | 14.64 / 16.97 / 19.74                | 22.68 / 30.43 / 27.23       |
| Burst after reconnect     | 15.27 / 17.47 / 20.27                | 17.12 / 24.73 / 25.79       |
| Calm home                 | 14.53 / 16.74 / 19.55                | 15.35 / 27.61 / 21.93       |
| Calm detail               | 12.12 / 15.11 / 17.93                | 17.62 / 31.20 / 19.93       |
| Calm return home          | 12.10 / 14.96 / 17.95                | 14.53 / 17.05 / 20.16       |

Decimal MB, three observations per cell, not independent trials. Post-GC (24): 739–3,744 nodes, 401–1,348 listeners. Natural (24): 741–3,748 nodes, 1,108–2,578 listeners. Heap rose in all eight matched forced series. Calm detail held 739 nodes but listeners rose 1,090 → 1,114 → 1,148. The Calm home censuses grew from 175,100 to 365,309 entries (summed shallow bytes 10,871,231 → 24,578,031); code +6,201,524 bytes, native +2,382,612, strings +2,254,060, closures +18,734 entries. HTMLDocument wrappers 2 → 14, Document 2 → 8. These are not counts of live pages or retained sizes. Initial census precedes detail loading. Warm caches, code compilation, CDP reconnection, instrumentation and real retention remain possible. **Unresolved:** compare preheated controls and inspect retaining paths; neither a leak nor a plateau is established.

Six trusted hidden → freeze → resume → visible sequences, with Playwright detached, native window occlusion calculation disabled and CDP explicitly requesting freeze for two seconds. Real tab switch, not spontaneous OS suspension. Hidden checkpoints sampled before freeze; periodic measurements after return. Resource Timing entries 12 → 106; zero decoded zero-transfer cache candidates, not proof of an empty app cache. Interval probe saw 1–2 active intervals (not timeouts), zero page WebSocket constructions. CDP task time divided by elapsed time: 2.30–6.97% over 41 adjacent intervals excluding six driver reconnections; not system CPU. Probes, snapshots and forced GC affect the workload.

**Two tabs, corrected.** The earlier synthetic alert write only tested storage. The [UI test](../bench/two-tabs.mjs) now loads both tabs before edits. B saw persisted data but stale UI. B's DEMO26 replaced A's DEMO14; B's stale edit to 100.0 replaced A's 105 for the same alert ID. Reload hydrated the winning state. These are ordered writes from concurrent views, not a simultaneous race. After suspension and resume, running the same prepared crossing independently in each tab produced one live-region update per tab for the same rule, zero mocked system notification calls and no announcement on reload. This shows duplicate in-app feedback is possible, not actual screen reader speech or duplicate processing of one shared network message.

**Historical E2E only.** The earlier 159/159 across Chromium, Firefox and WebKit does not validate this revision. The suite covers axe, keyboard navigation, reduced motion, 360/768/1280 px, theme persistence and CSP. Full current accessibility coverage, including contrast, remains unverified.

**Screen reader checklist (pending).** The following manual verification is not covered by axe or automated tests. Use Narrator (Windows) or VoiceOver (macOS) with the production build at `localhost:3000`. Record browser, reader version, expected vs actual speech and focus. Verify that ticks stay silent and a prepared crossing is announced once:

1. **Dashboard.** Navigate to `/`. Verify heading "Market overview" is announced. Tab through the six cards; each card heading should read "SYMBOL / USDT" as a link. The watchlist star button should announce "Watchlist SYMBOL / USDT" with pressed state.
2. **Detail.** Activate the first card link. Verify "Last market price" or the price value is announced. The chart figure caption should describe candle count and interval. Tab to interval buttons (1m, 5m) and verify labels.
3. **Screener.** Return to home. Tab to the table searchbox, not the alert pair filter. Type "demo2" and verify the table rows narrow. Column sort buttons should announce current direction.
4. **Alerts.** Navigate to `#alerts-title`. Verify "Price alerts" heading. Tab to the threshold input, fill a value, and verify the "Create alert" button. After creating, verify the alert appears in the list with announced state.
5. **Theme.** Tab to the theme picker. Verify "Light", "Dark", "System" buttons with pressed state. Activate each and confirm the visual change.
6. **Disconnect/reconnect.** Tab to "Disconnect" and activate. Verify "Last known price" is announced on cards. Activate "Reconnect" and verify "Fresh" state returns.

This checklist is not equivalent to assistive technology verification. Record results when executed.

**Before the test split.** Playwright failed: `Timed out waiting 240s for the test suite to run` and teardown timeout on all three attempts. Standard run: 157 passed, 2 not run. Dot reporter: 92 passed, 66 not run, one Firefox failure (`Keyboard focus on Threshold (USDT)`, `Test timeout of 30000ms exceeded`). Isolated output directory: 102 passed, 57 not run. Neither machine contention nor incorrect focus was established.

**Short follow-up, 2026-12-23, same local environment and build.** A one-off Node control used `nativeTabs()` with only `data:text/html,<button>Probe</button>` and no Pulse. Resolve the button by role, force GC, sample `Runtime.getHeapUsage` and `Memory.getDOMCounters`, detach the sample session. Three reads on one driver connection: 1,334,756 / 1,357,916 / 1,373,048 bytes, 13 listeners each. Reconnecting the driver before each of three more reads: 2,105,444 / 2,858,948 / 3,612,452 bytes, 26 / 39 / 52 listeners. This identifies a confounder, not the full cause of the historical trend. The revised runner preheats both profiles and detail, holds the detail at slot 2 and moves native suspension after the final census. `node bench/stability.mjs --smoke` passed eight samples and native resume; no new long run.

The Firefox trace included 127 selector waits and six screenshots. Split focus traversal and theme activation from layout screenshots and axe, retaining both themes and all three widths. `pnpm exec playwright test diagnostics.e2e.ts --project=firefox -g "keyboard focus order|responsive layout and axe"` passed 2/2 (6.0 s and 5.6 s), typecheck passed. This does not establish full-suite runtime.

**Final local validation, 2026-12-23 UTC.** Production application `b0239c3`, build `a3aANusG1uvfViNMKuGFX`, local test and benchmark changes only. `pnpm install --frozen-lockfile`, `pnpm audit` (clean, exit 0), `pnpm lint`, `pnpm typecheck`, `pnpm test` (107/107), `pnpm build` and `pnpm storybook:build` passed. `pnpm e2e --reporter=json` with an isolated output directory: 162/162 in 209.3 s, 54 per engine, zero skips, flakes or failures, two workers, unchanged timeouts. Firefox keyboard 7.1 s and layout/axe 6.0 s. This supersedes the earlier incomplete runs for automated coverage. `node bench/two-tabs.mjs` reproduced the UI, storage, lifecycle and announcement results above.

**Single connection.** `node bench/stability.mjs`, [raw data](../bench/stability-2026-12-23T19-41-41.jsonl), same hardware and versions as the replacement session; verified runner/helper hash in header. Headed 1280 × 800 demo seed 42. 1,803.6 s through end census, 300 s warmup including both profiles and chart, 10 excluded samples, 1,501.8 s observation through end census. Six cycles, 31.25 s targets. One time origin, one CDP document, zero observed page errors, sockets or navigation timeouts. After the end census, the same document passed trusted hidden, freeze, resume and visible checks with an explicit CDP freeze. This excludes suspension from the measured window. No simultaneous test workload.

| Position              | Forced GC MB (1 / 3 / 5) | Natural MB (2 / 4 / 6) |
| --------------------- | ------------------------ | ---------------------- |
| Burst home            | 11.90 / 14.23 / 14.85    | 19.59 / 20.81 / 16.50  |
| Burst detail          | 11.23 / 13.02 / 13.65    | 17.11 / 22.42 / 25.20  |
| Burst detail hold     | 11.43 / 12.71 / 13.42    | 26.93 / 16.94 / 14.33  |
| Burst return home     | 15.09 / 15.30 / 15.02    | 15.18 / 42.41 / 37.57  |
| Burst after reconnect | 15.56 / 15.69 / 15.41    | 16.96 / 19.73 / 23.01  |
| Calm home             | 14.95 / 14.98 / 14.70    | 14.23 / 16.23 / 15.33  |
| Calm detail           | 11.36 / 12.32 / 13.02    | 14.85 / 19.03 / 17.11  |
| Calm return home      | 11.23 / 12.16 / 13.09    | 12.84 / 13.84 / 14.14  |

Decimal MB. Forced (24): 738–4,060 nodes, 992–1,290 listeners. Natural (24): 742–3,747 nodes, 1,090–2,525 listeners. Five of eight forced series rose at both steps; Calm detail stayed at 738 nodes and 1,084 listeners. Calm home census entries 293,526 → 300,076; summed shallow bytes 16,252,002 → 18,908,797. Code +2,471,660 bytes, native +694,151, arrays +306,740, with offsets elsewhere. Document and HTMLDocument wrappers each stayed at two. Three points per series cannot establish a leak or plateau. Different builds, warmup and lifecycle schedules are not a controlled comparison. CDP task time / wall time 2.98–7.00% over 47 adjacent intervals, not machine CPU. Intervals 1–2, resource entries 18 → 99, zero decoded zero-transfer candidates; application cache size and timeout handles not measured.

**Contrast spot check.** A separate local Chromium demo home check with reduced motion and `AxeBuilder.withRules(["color-contrast"])` found zero violations. Passed / incomplete nodes: Light 360 px 138 / 76, Light 1280 px 165 / 49, Dark 360 px 138 / 79, Dark 1280 px 165 / 52. Incomplete nodes still need manual review; this is not full AA certification or a manual screen reader test.

**Correction after the approved stale-write guard, 2026-12-23 UTC.** The 30-minute data above predates this production change. Local build `9xNY4Uxc3-EvvL5-v0REr`, same Windows machine and toolchain, base `b0239c3`. SHA-256 of concatenated raw application files (alerts panel, alerts preferences, market favorite, market watchlist, lib preference-storage, in that order): `68644215352621216a0a86f3a4edcad59ae6bbd58724d5448485aa58f91f209c`. Frozen install, audit clean (exit 0), lint, typecheck, Next and Storybook builds passed. Vitest 109/109. `pnpm e2e --reporter=json` with temporary output: 162/162, 54 per engine, 195.3 s, no skips or flakes. `node bench/two-tabs.mjs` reproduced the old overwrite before the change; the updated test now verifies the newer values survive, warnings appear, and reload plus reapply works. Native suspension, one local announcement per tab and no notification calls or reload replay still passed. No simultaneous race guarantee.

**Short diagnostics only.** One-off Node probes using local Chromium, reduced motion, Calm seed 42, one connection. Seven home → DEMO14 detail (wait for chart curve) → home cycles at 1280 × 720, 200 ms settling after the first article, then CDP forced GC. Heap bytes: 8,831,100 / 9,589,640 / 9,912,400 / 10,228,380 / 10,493,884 / 10,559,128 / 10,626,544. One document, 1,209 nodes each time, 982 then 1,127 listeners for the last six. Growth slowed but did not stop. In the older census, code grew 2,471,660 shallow bytes while closures shrank 756,088. No specific retained application object was established; no speculative cleanup or long rerun.

**Contrast follow-up.** Same build, demo home, reload per theme/width. Axe color-contrast: zero violations. All 245 incomplete occurrences in this run were symbols (89) or partially obscured elements (156). Center each target with instant scrolling, hit-test its center, composite solid ancestor backgrounds and foreground in an sRGB canvas, then compare relative luminance. No missing or complex backgrounds in this sample. Minima: Light 360 px 7.54:1 (76), Light 1280 px 8.07:1 (47), Dark 360 px 9.23:1 (75), Dark 1280 px 9.23:1 (47). These are computed color checks after scrolling, not proof of unobstructed layout or full WCAG compliance. No token changes.

**Automated accessibility follow-up, 2026-12-23 UTC.** Manual listening unavailable. On `9xNY4Uxc3-EvvL5-v0REr`, Enter on Run crossing failed the focus check and the watchlist status was created too late. Local production build `ceVi2nIJ9uI7NU4kYp9yH`, same toolchain and application file order as above, SHA-256 `69173d838e1a97d3338883b1736e9b7b1e650925e8af250499bf70ec7cdb22b1`. `pnpm exec playwright test alerts.e2e.ts -g "Calm seed 42 crosses once" --max-failures=1` passed in all three engines (7.6 s). Focus returned to Prepare 99. Ordinary feed progress produced no observed nonempty live updates before the crossing; a single matching update was observed through the following tick and the message appeared in the ARIA snapshot. `node bench/two-tabs.mjs` verified pre-existing atomic status regions and accessible conflict text in Chromium. These tests do not measure speech or replace the manual checklist.

Frozen install, audit clean (exit 0), lint, typecheck, Vitest 109/109, production build and Storybook passed. `pnpm e2e --reporter=json --max-failures=1` with temporary output: 162/162 in 200.2 s, 54 per engine, no skips, flakes or failures. No long stability rerun; historical memory samples predate these UI changes.

**Resume:** M14.4 accepted locally. Application fixes: `116fbc2`; tests and stability evidence through `54e5104`. The interrupted `18-36-04` run is archived separately and excluded from the results. Local checks passed; verify CI against the published SHA. Next: M15.1 (not started).

**Remaining debt.** Manual Narrator verification (including conflict messages), memory attribution and truly simultaneous writes. Heap censuses are Chromium-only. No hosted smoke, field INP, real-user CLS or production monitoring in this local run.

## 14.3 Automatic detail entry

**Timeout investigation — still blocked.** Compared with the passing 221.991 s local M14.2 report, all 53 Chromium cases slowed in both initial failures (median per-case ratios 1.85 and 1.89). In the third run Firefox keyboard traversal passed in 11.19 s but all 29 completed WebKit cases slowed (median ratio 1.78). These comparisons do not isolate machine load from product behavior. Correction: the official trace reference was verified after the follow-up experiments.

With `pnpm exec playwright test --grep 'keyboard, focus, themes|saves outside highlights' --reporter=json`, Firefox exceeded 30 s at `Set alert for DEMO18USDT` with default tracing and at `DEMO24 / USDT` without trace screenshots (5/6 passed each). In the full suite with screenshots restored and trace snapshots disabled, Firefox traversal passed in 25.552 s, but the DEMO14 card image (8 s) and `Retry history` (5 s) were not found. Same 159 cases; 97 passed, two failed and 60 did not run at 240 s. All three commands exited 1. Neither trace change established a fix; restored the original configuration. Next isolate the 1m/5m requests and the card's sample timeline, and compare per-step timings on the same host against the unchanged base before modifying focus assertions. No further runs in this investigation.

**Blocked locally.** Frozen install, audit (clean), focused tests 15/15, typecheck, Vitest 107/107, Next and Storybook builds exited 0. Three full `pnpm exec playwright test --reporter=json` runs exited 1: 93 passed / 1 failed / 65 not run, 91 / 1 / 67, then 135 / 0 / 24. Firefox hit `Test timeout of 30000ms exceeded` at `Keyboard focus on Condition` and `Keyboard focus on Send invalid data` respectively. The last run after an idle pause passed 53 Chromium, 53 Firefox and 29 WebKit tests before the global limit. The suite reported `Timed out waiting 240s for the test suite to run` and a teardown timeout. No retries or limit changes. Variable execution speed and focus-check overhead are hypotheses, not established causes. Review per-test durations and focus traces before any further attempt. The official API references were checked after the third run; earlier progress citations were invalid.

**Resolved.** The root cause was real-time scheduling jitter crossing the demo simulator's 300 ms gap threshold. Under machine load, Playwright's timer resolution lagged enough that message arrivals appeared gapped, triggering `interrupt()`, incrementing epochs, invalidating card history and forcing slower re-checks. A Firefox probe confirmed: with `runFor(400)` the card reached five observations in 8 s; with `fastForward(400)` it stayed at one. A 429 followed by a `fastForward` jump also caused a spurious retry-history disappearance. The fix installs `page.clock` in three timing-sensitive tests (`price card uses observed samples`, `late history, failure and interval recovery`, `delayed aggregate`) to decouple them from real-time scheduling. No production code changed. The `late history` test was also restructured: separate URL-matched route handlers per interval, explicit `waitForRequest`/`waitForResponse` guards, response status assertions and read-count verification.

Two consecutive full runs: 159/159 × 2, both 3.3 min (198 s), exit 0. Gates: frozen install, audit clean, lint 0, typecheck 0, Vitest 107/107, Next build 0, Storybook build 0. The focused subset (3 tests × 3 browsers) passed 9/9 in 15.9 s before the full runs. The probe script and evidence directory are outside Git.

Base `8ba35b2`, last accepted 14.2. [Measured tree, methods, script budgets and tables](bench-14-3.md). Added a browser probe, ordered batches, report and tests, plus two test-only server scenarios. No delivered code or dependencies changed. The initial pilot stopped on missing warm LCP in live Calm at 1280 (FCP 124 ms). Its partial file was kept outside Git; no pilot timings entered the final series. The measured runner used a blank navigation between direct visits. The report-only mode grouping was corrected after collection. See the [decision](decisions.md#143-automatic-detail-entry). Remote validation pending CI after push. Next after acceptance: 14.4.

## 14.2 Publication, subscriptions and table size

Base `2ed9e6e`. Added ordered, resumable batches, separate subscription and favorites series, and a report generator. [Protocol, fingerprint, interruption, five raw files and 120 trials](bench-14-2.md). Batch sizes: engine and cards 6 each, subscriptions 4, each screener series 4 then 16. The nine tracked historical JSONL blobs matched HEAD. No application or dependency changes. API documentation was checked after implementation, not before it. Resume assumes the same machine, dependencies and intact build output; BUILD_ID is not a checksum of the bundles. Keep full terminal output alongside the data: the runner records successful observations, not exceptions.

Local exit 0: frozen install, audit (clean), focused replay and checkpoint tests 12/12, typecheck, Vitest 104/104, Next production and Storybook builds. First `pnpm e2e` exited 1 at the global timeout (125 passed, 34 not run). Isolated `pnpm exec playwright test --reporter=json` exited 0 in 221.991 s, 159 passed across Chromium, Firefox and WebKit, none skipped or flaky. No timeout, worker, coverage or retry changes. Remote CI and deployment unverified for this tree. Next after acceptance: 14.3.

## 14.1 Correctness before performance

Milestone 14, local input tree based on `0d26754` (last accepted: 12.3). Session `29471982-858b-48b2-8c0e-b09f5fdb1cd8`, 2026-12-22 by the runner clock. SHA-256 `adea78601c1498cf0b5e7d303bfae20d0e8e7c2ca4b7a3295ccf3cd9b3c9f4b3`: sort nonempty paths from `git ls-files -co --exclude-standard -z -- src e2e bench package.json pnpm-lock.yaml tsconfig.json next.config.ts playwright.config.ts .node-version postcss.config.mjs`, excluding `.jsonl`; hash each UTF-8 path, NUL and working bytes. Nine historical JSONL files unchanged. [Decision and limits](decisions.md#141-correctness-before-performance). No remote validation of this tree. Next after acceptance: 14.2.

Windows 11 10.0.26300, i7-1355U, 12 logical processors, about 16 GiB RAM, display reporting 60 Hz (not a browser calibration). Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build. Playwright 1.66.0 headless: Chromium 160.0.8195.19, Firefox 162.0, WebKit 27.2. Default 1280 × 720 with test-specific overrides. Demo and intercepted live fixtures only.

| Contract                                           | Local evidence (passed)                                                                                                                                                                                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publication equivalence                            | `bench/experiment.test.ts`: engine and card series, each Calm / proxy / Burst, `message` then `item` then `frame`. Same ordered inputs, rejected indices/reasons, hits, candle history, alerts, counts and view after drain. No pending work.            |
| Delayed snapshot, obsolete generation, silent pair | `src/features/feed/reconcile.test.ts`, `contracts.test.ts`, `market.test.ts`; delayed aggregate case in `e2e/diagnostics.e2e.ts`. A later snapshot cannot replace a newer tick or arm an alert.                                                          |
| Cancellation, 429 and interval changes             | `e2e/live.e2e.ts` cancels card reads and checks snapshot throttling. `e2e/diagnostics.e2e.ts` holds 1m history, switches to 5m, handles 429, retries and returns to 1m. `src/features/feed/transport.test.ts` serializes changes while ACKs are pending. |
| Return and reconnection                            | `e2e/diagnostics.e2e.ts` returns from detail with Burst and seed 43, recovers intercepted transport. `src/features/alerts/engine.test.ts` requires a new baseline. `e2e/isolation.e2e.ts` guards both transports and SSR.                                |
| Accessibility                                      | `e2e/diagnostics.e2e.ts` exercises keyboard and themes at 360, 768 and 1280 px, focus and axe scans. Not manual screen reader or physical device evidence.                                                                                               |

Run `pnpm exec vitest run bench/experiment.test.ts bench/progress.test.mjs --testTimeout=5000 --reporter=verbose`: 7/7 including checkpoint validation (4/4 before extension). For independent evidence, use a fresh UUID directory outside Git. Run `pnpm exec vitest run bench/experiment.test.ts --testTimeout=5000 -t "preserves calm semantics" --reporter=json --outputFile=semantics-calm.json` with an absolute output path there. Substitute `calm`, `proxy`, `burst` in order for `semantics`, then `card`; one passing comparison per file, six files saved. Resume only missing cases with matching inputs and environment; preserve failures and use a new ID for reruns. One comparison includes three policies. Seed 42, 4 s simulated, 16 ms frame buckets, 20 / 400 / 2,000 generated items plus explicit probes. No warmup or timing claim for deterministic checks.

Frozen install, typecheck, Vitest 99/99, Next and Storybook builds passed. `pnpm e2e --reporter=json --retries=0` with `PLAYWRIGHT_JSON_OUTPUT_FILE` outside Git: 159/159, 53 per engine, two workers, 182.0 s, exit 0. Audit clean, exit 0.

### Runner preflight and handoff

No package benchmark alias. Reviewed `node bench/run.mjs`, `node bench/run.mjs --cards` and `node bench/screener.mjs` without running performance trials. Engine uses the product market and replay; cards use `PriceCard` and the product series helper but a separate Save button. The screener runner patches a copy; all four insertion strings matched once. No benchmark import found in `src`. Static compatibility is not a browser trial.

Before timing, freeze tree, session ID, browser/display calibration, 1280 × 800 headed Chromium, production webpack build, profiler setting, seed 42 and idle workload. Test whether publication work falls without latency or semantic regression. Keep five rotated rounds, separate 5 s warmup and 30 s samples for proxy/Burst; record counts, processing, selection, rendering and latency per condition. Screener uses alternating full/virtual order, 2.3 s settling and a 4.2 s interaction window; separate favorites from original actions. Never pool different builds or sessions. Keep instrumentation outside the shipped app.

Use session/runner/round/profile/variant as the trial key. Preserve flushed JSONL outside disposable build directories before rebuilding. Only the card runner currently supports `--resume=experiment-XXXXXX`; validate tree, build, calibration and prior rows first. Engine and screener have no native resume: require tested bounded batches and missing-key selection before long runs. Do not append a fresh session to a partial one. No performance results in this checkpoint.

## 12.3 Screener and alert forms

**Correction after [CI #30](https://github.com/lucaasmgva/pulse/actions/runs/51135447489) on `449a20b`:** The suite and teardown reported the 240 s limit. 149 passed, ten did not run, no individual failure reported. The log does not isolate a slow test or prove an independent teardown problem. [Clock and focus changes](decisions.md#123-screener-and-alert-forms) leave the application, paint windows, workers and deadlines unchanged.

Windows, toolchain below, same Next production build, default demo seed 42 and existing scenario fixtures including intercepted live. `pnpm e2e --reporter=json --retries=0`, two workers, three browsers, one baseline and one final run. Both passed 159/159, exit 0. Wall time **197.3 s before, 206.7 s final**. Summed browser test times, not wall time: silent feed 18.93 → 4.72 s; keyboard and focus 29.53 → 28.60 s. No demonstrated suite-wide speedup. Two intermediate runs with simulated Burst timers passed in 183.1 and 212.1 s; WebKit catalog varied from 5.7 to 11.2 s, so those timer changes were removed. The first intermediate run logged a WebServer exit 1 at the end despite zero report errors; not reproduced in the next two runs. No test listeners remained after the final run.

Final local source/test SHA-256 `7400b346621b4e027800b021f107879891f8634f15ff658ba93295b0b03707d3` (method below). Frozen install, typecheck, 96/96 Vitest, Next and Storybook builds passed; audit clean. Remote result unverified. M12.3 remains open.

**Correction after [CI #29](https://github.com/lucaasmgva/pulse/actions/runs/51081754806) on `438e05b`:** Firefox received DEMO14USDT instead of DEMO26USDT in the demo isolation check. Suite and teardown reported the 240 s limit (144 passed, one failed, 14 not run). With the original predicate, replaying the first local candle request after registering the second listener reproduced the mismatch: `pnpm exec playwright test --grep 'unapproved production stays demo' --project=firefox --reporter=list --retries=0` (one failure). After [URL correlation](decisions.md#123-screener-and-alert-forms), `pnpm exec playwright test isolation.e2e.ts --reporter=list --retries=0` passed 9/9. Neither the runner’s exact response sequence nor a causal link to the timeout was established.

Local correction, same Windows toolchain and hash method below, `aedd181e4b48df2fb91e6bb44b7056e662b46e9b71a65f531b924b5a6fa5841e`. Frozen install, typecheck, Vitest 96/96 and both builds passed; audit clean (exit 0). The combined reporter invocation failed before producing a report. `pnpm e2e --reporter=json --retries=0` on the production build, report start 2026-12-22T18:19:05Z, two workers, one run with existing fixtures: 159/159 in 196.9 s, 43.1 s below the limit. Summed test durations (not wall time): diagnostics 175.5 s, live 100.0 s, isolation 15.7 s. Slowest case: Firefox keyboard, focus, themes and responsive layout (12.8 s). No timeout change. Remote validation pending; 14.1 remains blocked.

Milestone 12, Windows, 2026-12-22 per local measurement clock. Last accepted: 12.2 on `d8eb757`. Local SHA-256 `53c29ec7c686b3f9d65b41c65864d249e115a36d26e87f2574e19e714c0c6c3b` over sorted tracked and untracked `src` and `e2e` paths, each followed by NUL and working bytes. Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production builds, Playwright 1.66.0. [Design decisions](decisions.md#123-screener-and-alert-forms). Remote CI and deployment unverified for this tree. Next after acceptance: 14.1.

Local scripts and captures outside Git: `node check.cjs before` and `node check.cjs after`, Chromium demo Burst seed 42, reduced motion. One search, refresh, sort, relevance, invalid threshold, create, edit, cancel and remove flow per width (360/390/768/1280/1440 × 840) and theme (light/dark/system with dark OS). 15/15 each, two captures per combination per build, 60 total. Page width stayed within the viewport; table content at 360 grew from 992 to 1056 px. Final axe samples covered the screener and invalid form at 360 and 1280 in light and dark. The 390 dark run used 120 ms latency and 1 MB/s throughput. At 360, checked reduced height, landscape and 200% CSS zoom at 720 px. Dynamic prices and times vary.

`node resume.cjs`: one 360 × 800 Chromium run, 15 targets at least 44 × 44 CSS px, decimal input hint present, query, ranking time and draft retained after simulated freeze/resume, submit passed. Reduced viewport height is a keyboard proxy, not a native keyboard test. No physical device, native zoom or manual screen reader verification. Frozen install, typecheck, Vitest 96/96, Next and Storybook builds passed. Replaced a nonsemantic action group flagged by Biome with a fieldset. Final `pnpm e2e --reporter=list`: 159/159 across Chromium, Firefox and WebKit, two workers, exit 0. Audit clean, exit 0.

## 12.2 Cards and charts

2026-12-21, Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production builds. Last accepted: 13.3 on `4e155f5`. Local SHA-256 `dff76235d51e4f14f0dc61e9c4bbfe20464cdeec6c2f0d1b8588197ccb5f771c` over sorted tracked and untracked paths under `src`, `e2e`, `.storybook` plus `bench/cards.tsx`, each followed by NUL and working bytes. See [layout decisions](decisions.md#122-cards-and-charts). CI and deployment unverified for this tree. Next after acceptance: 12.3.

Local evidence outside Git: `node capture.cjs before` and `node capture.cjs after`, Chromium via Playwright 1.66.0, Calm seed 42, reduced motion, light/dark/system (dark OS), 360/768/1280 × 800. One overview and DEMO14 detail per combination per build, 18 images each. Samples vary with the feed. Cards containing both actions went from 0/6 to 6/6; neither page exceeded the viewport. In all nine final sessions the `recharts-line-curve` marker appeared in script responses only after navigation, not a byte-level bundle audit.

`node stories.cjs`: the price line initially measured 38 px of content in 36 px. Increased line spacing. All 14 Storybook 11.0.6 stories × light/dark passed overflow, favorite toggle and axe contrast checks in Chromium at 720 × 900 with 200% CSS zoom. Four extra captures cover long and fractional values. This is not native browser zoom or a manual screen reader test.

WebKit focus failed in the first targeted run (8/9); restoring the original explicit link tab index yielded 9/9. First full run: 155/156, WebKit timed out waiting for Watchlist (1) after reload. An early click was possible, not proven. Disable the star on pre-session cards and check its pressed state before and after reload. `pnpm exec playwright test --grep 'server quote is available' --project=webkit --repeat-each=5 --reporter=list --retries=0`: 5/5. An inconclusive output capture was not counted. Final `pnpm e2e --reporter=list`: 156/156, Chromium, Firefox and WebKit, exit 0. Frozen install, typecheck (including the adapted replay consumer), Vitest 96/96 and both builds passed. Audit clean, exit 0. No new benchmark timings or production checks.

## 13.3 Contextual alerts

2026-12-21, Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build, Playwright 1.66.0. Last accepted: 13.2 on `4b2b042` (CI #26 for the base only). Local SHA-256 `835ae7ab371de0623b517ef62f8972853b37cb3bd7315c2d6edaa49690d3e693` over sorted `src` and `e2e` paths, each followed by NUL and working bytes. Frozen install, typecheck, `pnpm test` (96/96), Next and Storybook builds passed. Audit clean, exit 0.

Chromium reproduced a lost draft when changing profile: Save changes disappeared. Keeping the [editor mounted](decisions.md#133-contextual-alerts) preserved edits through Burst → Calm → Burst without retaining simulator readiness. The focused alerts and keyboard run passed 27/27. Two subsequent full runs finished 155/156: WebKit stayed in Calm during the row recycling check (31 instead of 301 rows), then during filtered keyboard navigation (12 instead of 112). A readiness race was plausible, not proven. Disable profile buttons until activation, assert initial counts for recycling and wait for enabled before Enter in the search test. Both tests check the pressed state. `pnpm exec playwright test --grep 'search restores Burst|recycling a focused row' --project=webkit --repeat-each=5 --reporter=list --retries=0`: 10/10. Final `pnpm e2e --reporter=list`: 156/156, two workers, Chromium, Firefox and WebKit, exit 0.

Calm seed 42, DEMO1USDT ≥ 100: 3/3 accepted, one trigger at 101, final price 99 on overview and after navigating to detail and switching to 5m. Covered draft confirmation, cancellation, persistence, rearm, invalid pair input, 50-rule limit, intercepted live search and mocked notifications. Keyboard at 360/768/1280 px in both themes, touch and axe checks. No real exchange, production, system notification or manual screen reader verification. Pending acceptance and remote checks; next: 12.2.

## 13.2 Market search

2026-12-21, Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build, Playwright 1.66.0. Last accepted: 13.1 on `204a211` (CI #25 applies only to that commit). Local `src` and `e2e` SHA-256 `69b622374924715f3b523e7953ffaecf630a2a28a7a132766d050b68e086c8b4` using the method below. `pnpm exec playwright test --grep 'exact market precedes' --reporter=list --retries=0` against the previous build failed: the intercepted search fixture returned BNSOLUSDT before SOLUSDT. After [ranking changes](decisions.md#132-market-search), 12/12 focused checks passed. `pnpm e2e --reporter=list`: 141/141, two workers, Chromium, Firefox and WebKit. Calm and Burst (default seed 42), back from detail, explicit order on reload, empty and cleared search, virtual row focus recovery, keyboard at 360/768/1280 px in both themes and axe at 360 px. Frozen install, typecheck, 95/95 Vitest, Next and Storybook builds passed. Audit clean (exit 0).

Local filter microbenchmark: `node --input-type=module` importing `filterPairs` directly from TypeScript. Synthetic DEMO1 through DEMO300 against USDT in numeric order, no seed or prices, `demo2`, movement `all`, 111 hits. Using `performance.now()`, discard 10 warm-up batches, sort 100 batch means of 100 calls each and take ranks 50 and 95. Baseline `204a211`: 0.00499 / 0.00865 ms per call; ranked: 0.01177 / 0.01940 ms. Single run per version, excluding table modeling, rendering and input latency. Virtualization unchanged. Remote checks and acceptance pending; next: 13.3.

## 13.1 Catalog watchlist

2026-12-21, local tree on `9d42167` (12.1 accepted, CI #24 for that base only). SHA-256 `f832540377757e8273428c61216bf7ee81c040ea36400600b0f0dbf81d76c0ba` over sorted `src` and `e2e` paths, NUL and working bytes per file. Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build, Playwright 1.66.0. Frozen install, typecheck, `pnpm test` (93/93), Next and Storybook builds passed. `pnpm audit`: clean, exit 0.

`pnpm e2e --reporter=list`, two workers, one case per engine (Chromium, Firefox, WebKit) for each scenario. First run 121/126: corrected a Details link locator and waited for the detail URL and region before testing Back. Final 126/126. Calm/Burst seed 42: saved seven, restored after reload, kept DEMO300USDT while unavailable, returned focus after removal and retained in-memory edits on quota failure. Keyboard, touch, axe and both themes; keyboard pagination at 360, 768 and 1280 px. Seven-pair intercepted live fixture: six initial card reads, one additional read for DOT on page two, zero additional reads on immediate return to page one, one market socket through detail and back. No real exchange traffic or production measurements. See [decision](decisions.md#131-catalog-watchlist). Pending acceptance and remote verification; next: 13.2.

## 12.1 Structure and hierarchy

**Second correction, 2026-12-21:** [CI #23](https://github.com/lucaasmgva/pulse/actions/runs/50898506800/job/157112628399) failed on `6bdb095` (113/114). WebKit reached the expected fragment and selected Dark, but the context lookup returned no theme cookie. The test stopped before reload. Native Windows WebKit did not reproduce this. A local probe on demo Calm seed 42 found the cookie in the document, context and server-rendered HTML even when WebKit did not expose it in the reload request headers. Simulating a resolved Cookie Store write with no effect reproduced silent loss on reload. This does not prove the Linux cause; the local Docker Linux engine was unavailable.

Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build, Playwright 1.66.0. `pnpm exec playwright test --grep 'theme survives a silent' --reporter=list --retries=0` failed on the original build in all three engines. After [verified writes](decisions.md#121-market-navigation), the same command with `--grep 'theme survives a silent|Market shortcuts'` passed 6/6, including blocked writes, touch and reload. `pnpm e2e --reporter=list` passed 117/117 with two workers. Frozen install, typecheck, 91/91 Vitest, Next and Storybook builds passed; audit clean (exit 0). Local `src` and `e2e` SHA-256 `5b6ecbcebd4f0fe256daf848f56bf502551adceb36c9b6e9ce76fa610d37d8b7` (method below). Last accepted: 12.1; remote validation pending before 13.1.

**Correction, 2026-12-21:** [CI #22](https://github.com/lucaasmgva/pulse/actions/runs/50895088725) failed on `c690bee` (113/114). WebKit on Ubuntu did not expose `pulse-theme=dark` within five seconds. No trace was uploaded. On Windows with the versions below, demo Calm at 360 × 800, seed 42 to 43, `pnpm exec playwright test --project=webkit --grep 'Market shortcuts' --repeat-each=3 --workers=1 --retries=0` passed 3/3 before edits. A separate local Node probe recorded touch and click targets and fragments in two WebKit instances with five fresh contexts each. All ten saved the cookie via the document fallback, but one tapped Dark while still on `#screener`. This demonstrates a timing gap, not the cause of the missing cookie in CI.

Local follow-up on `c690bee`, sorted `src` and `e2e` fingerprint `ccdb7d27e6894a9b009d8bf01ddcf8a9de1e0bf0597f41ddbd62e0aa296601b4` (method below). Require `#overview` and verify selection before checking persistence. No app changes. Same focused command with `--repeat-each=10 --workers=2` passed 10/10. `pnpm e2e --reporter=list` passed 114/114 across all three engines. Frozen install, Next production build, typecheck, 91/91 Vitest and Storybook build passed; audit clean (exit 0). Remote validation pending before resuming 13.1.

2026-12-21 · Milestone 12 · R3 · Last accepted: 11.4. Local `main` based on `75542bb`, uncommitted. CI and deployment unverified for this tree. No production or external market probes. Next after acceptance: plan 13.1. See [market navigation](decisions.md#121-market-navigation).

Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production builds. Local Chromium, reduced motion, 800 px high, light and dark system preferences. `node capture.cjs baseline` and `node measure.cjs final` in the local evidence directory outside Git. One screenshot per combination per build (30 each): Calm seed 42 overview and screener at the five-second clock mark, disconnect, DEMO14 detail after chart render and intercepted live network failure. Dynamic samples can vary. Heading and appearance offsets from document top in CSS pixels, before to after:

- 360: overview 116 to 209, screener 5022 to 3035, theme 5835 to 104.
- 768: overview 116 to 161, screener 2651 to 1550, theme 3332 to 56.
- 1280: overview 116 to 113, screener 2208 to 1079, theme 2889 to 8.

Previously, the mobile watchlist wrapped below the heading and technical panels separated prices from search. The new header costs vertical space on narrow screens, including above the detail chart. The watchlist now fits beside the heading in the 360 px sample. No global overflow in these captures; the table still scrolls internally. Final demo home header heights with scripts held and after hydration matched at 165, 117 and 69 px respectively in both themes. This is not a general guarantee against layout shift. The paint probe again saw two local demo detail history requests in one WebKit sample; cause unverified. No history policy change.

Passing Playwright tree SHA-256 `9341cfcf58da62bfbd95806ffee8dc46aad43908455ae92f596ba94e93bf6d7e` over sorted `git ls-files -co --exclude-standard -z -- src e2e` paths, each followed by NUL and working file bytes. Only tests changed between final captures and that run. Final tree `ff84f4e1093f18586dc891063093997baa5dfd19f35e9a3809331847036029a9` differs only by Biome wrapping the theme fieldset attributes after lint reported a formatting error. Typecheck passed again; browser tests were not repeated after formatting. Frozen install, 91/91 Vitest, Next and Storybook builds passed. `pnpm audit`: clean (exit 0). After a WebKit tab-order failure, explicit zero tab indices on header links passed the focused check.

`pnpm e2e --reporter=list` (two workers): 113/114, 113/114, then 114/114 across Chromium, Firefox and WebKit, including axe, keyboard, touch, reduced motion, source isolation and CSP checks. First, WebKit timed out selecting the Burst-only alert pair. Next, the table showed 31 instead of 301 rows after Back. Assert the initial catalog and the transition to Burst before selecting a pair or leaving the dashboard; check profile and count on return. No timeout increase or automatic retries. Timing is a hypothesis, not a confirmed cause. Automated coverage does not replace manual screen reader testing.

## 11.4 Freshness and traffic

2026-12-21 · Milestone 11 · R3 · Last accepted: 11.3. Local `main` at `45492ee`, uncommitted. Before: 11.3 fingerprint below. After: SHA-256 `598d540c846e96bcaf979f1dcb965fc0c7c8db4f9f4d117251821eabefb44c5e` using the same sorted path/NUL/bytes method. CI unverified for these edits. No deployment, production or external market probes. Next after acceptance: plan 12.1.

Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build, demo Calm seed 42 and intercepted live BTCUSDT. [Paint probe](../e2e/paint.e2e.ts): `pnpm exec playwright test --project=chromium --workers=1 --grep 'paint live'` (before: equivalent observer without the new assertions; final sample from `pnpm e2e --reporter=list`, two workers). One observation per cell at 1280 × 720. TTFB / LCP in ms, raw layout shift sum as a short-window CLS approximation, document plus resource timing entries excluding socket. No input. Hold external scripts until 350 ms after the HTML response, then sample two seconds after load. This separates visible server output from hydration, not the arrival time of each streamed chunk. No field metrics or speed claim: scheduling, warm-up and concurrent load vary.

| Chromium            | Before: TTFB / LCP / shift / requests | After: TTFB / LCP / shift / requests |
| ------------------- | ------------------------------------- | ------------------------------------ |
| Demo home           | 26.7 / 100 / 0.0014 / 11              | 10.8 / 92 / 0.0012 / 11              |
| Demo detail         | 23.3 / 108 / 0.0230 / 15              | 12.8 / 88 / 0.0221 / 15              |
| Live fixture home   | 13.7 / 108 / 0.0018 / 13              | 10.4 / 104 / 0.0018 / 13             |
| Live fixture detail | 20.2 / 80 / 0.0375 / 17               | 10.8 / 84 / 0.0192 / 16              |

Home already showed the snapshot. Direct detail previously showed a loading message; both modes now include the price heading before hydration. Live 99.00 persisted across hydration, one clock read, one snapshot refresh, one socket and one history read on each route. Detail previously fetched history twice as the initial generation changed. An intermediate demo home regression (shift 0.0435–0.0445 in three Chromium runs) led to stacking narrow card footers. Demo detail made two local history calls in one exploratory Chromium run and the final WebKit run, one in three isolated Chromium repeats and final Chromium/Firefox. Cause unverified; no Binance calls in demo. Do not infer a single demo read guarantee.

- [Controlled clocks](../src/features/feed/transport.test.ts): open without ticks, quiet pair with active peer, unknown source clock, recent receipt invalidated on interruption, global silence, candles without prices, late arrivals, freeze/resume and reconnect. In the test's 800 ms window a tick already 700 ms old expires after 101 ms despite recent receipt. The previous aggregate used receipt alone. A disconnect can invalidate a zero-second receipt. An unknown source age cannot arm an alert; the first valid observation after a gap rebuilds the reference. No live threshold change. [Reconciliation](../src/features/feed/reconcile.test.ts) and the silent browser fixture distinguish cache age zero from unknown tick age. No evidence that route zero caused a fresh label.
- [Traffic regressions](../e2e/live.e2e.ts): one tab, six distinct initial history reads, none added during 125 simulated hidden seconds, six on return, no missed-minute replay. One-pair cache hit across filtering, pending request aborted on removal, demo switch isolated. After 181 hidden seconds a failed foreground refresh retained history with a warning. Another focus after 429 previously produced request three; now two total. Also covered 503 and discontinuous history. [Budget and trade-offs](decisions.md#114-price-age-and-history). Visibility is synthetic, not OS throttling; no cross-tab rate guarantee.
- Local gates passed: frozen install, typecheck, Biome, Vitest 91/91, Next and Storybook builds, audit clean (exit 0), Playwright 111/111 in Chromium, Firefox and WebKit including isolation, axe, keyboard and themes at 360/768/1280 px. Manual assistive technology and production behavior remain unverified.
- **Correction (2026-12-21):** The local lint pass preceded the final table edit. [CI run 20](https://github.com/lucaasmgva/pulse/actions/runs/50862240455) failed at `pnpm lint` on `8c8be52` because Biome required aligned Markdown columns. Subsequent CI steps did not run. The pre-commit check excludes Markdown, so run the full lint command after documentation edits.

## 11.3 policy checks

2026-12-21 · Milestone 11 · R3 · Last accepted: 11.2b. Local `main` at `45492ee` plus uncommitted changes. SHA-256 `e986865d4f372dc38f85535bd270b147956b36d6d3452d3dea89ce328eda1d0f` over sorted nonignored tracked and untracked files under `src` and `e2e` (each relative path, NUL, bytes). CI unverified for this tree. No deployment or public probes. Next after acceptance: plan 11.4.

Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build. The linked Next guides showed 16.5.3; behavior was checked against the pinned build. One full local run: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (90 passed), `pnpm build`, `pnpm storybook:build`, `pnpm audit` (clean, exit 0) and `pnpm e2e` (90 passed across Chromium, Firefox and WebKit, including axe, keyboard and theme coverage). Demo Calm/Burst, default seed 42, and isolated live fixtures. No benchmark.

- Before: local `next start` and `node e2e/live-server.cjs` returned HTML 404 without CSP for `/missing`, `/api/unknown`, `/404` and `/500`. Ordinary demo requests on the E2E server also received the loopback socket allowance. In a local Playwright Report-Only experiment retaining existing headers, one pass per engine, `style-src-elem 'self'; style-src-attr 'none'` reported four attributes and one style element on the default 404. Direct detail and the theme, Burst table and chart flow showed none. An attribute control produced a report in each engine. Reports stayed local.
- After: [route checks](../e2e/security.e2e.ts) cover HTML 200 (home, detail, live bootstrap failure) and 404 (invalid symbol, generic, nested and unknown API), distinct nonces, matching scripts and exact connection destinations. PNG metadata images, JSON snapshots and demo history, duplicate and unknown parameters, the 120-row cap and live refresh timeout (503) were checked separately. Snapshot destinations are fixed; refresh budgets are 2400 ms live and 2500 ms demo. History is a local fixture. No unhandled HTML 500 or provider error was induced; `/500` was a missing path, not a 500 test.
- The first WebKit theme assertion saw `aria-pressed=false`; the test now waits for the hydrated table before clicking. An automation-injected eval probe was inconclusive; a nonce-bearing script in a local document served with the captured policy confirmed enforced blocking in all three engines. No unexpected policy violations on the exercised demo and live chart flows. The replacement 404 had no horizontal overflow or observed policy violations at 360, 768 and 1280 px in each engine. See [decision](decisions.md#113-document-policy).

## 11.2b isolation checks

2026-12-21 · Milestone 11 · R3 · Last accepted: 11.2a. Local `main` at `45492ee` plus uncommitted documentation and tests. Test delta SHA-256 `47750914cfcb97c6c7c0618dfb20fb912e5b382e42b73ad1884e54cc8db08233` (in order: `e2e/isolation.e2e.ts`, `e2e/live.e2e.ts`, `e2e/network-guard.cjs`, `src/features/feed/mode.test.ts`; concatenate each relative path, NUL and file bytes). CI unverified for this delta. No release or remote probe. The [11.2a decision](live-data.md) is unchanged. Next after acceptance: plan 11.3.

Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 local production build. One full run: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (89 passed), `pnpm build`, `pnpm storybook:build` (nonfatal directive warning), `pnpm audit` (clean, exit 0), `pnpm e2e` (78 passed including axe, keyboard and theme checks at 360/1280 px). Existing fixture profiles and seeds; no external price comparison or benchmark.

- Unit cases: explicit local loopback, preview branch and host, unknown environments, missing, false, malformed and valid approvals. Production selection checks flags, not a canonical host. Live fixtures exercise unavailable bootstrap, retry and explicit demo selection. Watchlist round trip and alert preference checks cover source separation.
- Chromium, Firefox and WebKit, once per browser: simulated production requested live with invalid approval, `?mode=live` and `pulse-demo=0`. Default Calm demo rendered SSR quotes, hydrated, refreshed a demo snapshot and navigated to detail. Direct detail returned demo metadata and history, the OG route returned a PNG and invalid detail returned 404. Zero Binance fetch or WebSocket attempts recorded on either side of these scenarios.
- Separate controls: browser fetch and WebSocket rejected before dispatch; preloaded Node contexts registered both controls. The actual live snapshot route caught one blocked REST attempt per control server and returned 503. No test servers remained listening. The Next market routes were dynamic. The observer is loaded only by the test runner, not imported by application code or enabled during normal builds. Generated artifacts were not independently inspected. See [coverage limits](decisions.md#112b-demo-isolation).

## 11.2a live data review

2026-12-21 · Milestone 11 · R3 · Last accepted: 11.1. Local `main` at `45492ee` plus the uncommitted 11.1 documents. Next after acceptance: plan 11.2b separately.

- **Observed:** the original README at this SHA records the December 19 owner decision. The [live data record](live-data.md) distinguishes historical browser and runtime evidence from unknown current state.
- **Authorized:** local documentation and validation only. No production checks or changes.
- **Executed:** traced source selection, snapshot relay, history and streams; reviewed official sources and documented fallback and rollback. No application changes. CI below covers the base only.
- **Local validation:** one Windows run on the same application tree as 11.1 (Node 26.14.0, pnpm 12.26.0, Next 16.5.2, demo production build and fixture-backed live tests). `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test` (87 passed), `pnpm build`, `pnpm storybook:build` and `pnpm e2e` (69 passed across Chromium, Firefox and WebKit) succeeded. `pnpm audit`: clean, exit 0. Initial lint flagged CRLF in the new document; normalized to LF. No production probe or benchmark.

## 11.1 baseline

2026-12-21 · Milestone 11 · R3 · Last accepted: milestone 10. Local review of `main` at `45492ee52b6853014a9bc5dc00e6bf37b5f4d1fa`, tree `30d0d804b65138b07b45ac450cf24aa5f9ee1271`. Clean before and after the baseline run; local `origin/main` matched. Recent changes: automatic detail chart (`b564bd5`), production source gate (`d08ff6b`), live card history (`45492ee`). The documentation split is an uncommitted change on top. Next after acceptance: plan 11.2a.

**Local — passed.** Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. One run from the repository root, telemetry disabled. `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (87 tests in 16 files), `pnpm build`, `pnpm storybook:build` (nonfatal module directive warning), `pnpm audit` (clean, exit 0; no known findings to triage), `pnpm e2e` (69 passed). Playwright used Chromium, Firefox and WebKit with demo and fixture-backed live servers on loopback ports 31725 and 31726. Includes keyboard, themes, 360/1280 px and axe checks. Scenario-specific inputs, not a benchmark or a manual screen reader review. These counts are observations, not thresholds.

**Remote CI — passed for the base only.** [Pulse checks](https://github.com/lucaasmgva/pulse/actions/runs/50525496183) reports success for the exact push SHA above. The workflow runs frozen install, typecheck, lint, tests, Next build, browser installation, E2E and Storybook; audit is separate. No CI result for the uncommitted documents.

**Production — historical evidence only.** The recorded December 19 production deployment was READY for `45492ee`. The public browser check at the [documented production URL](https://pulse-lyart-ten.vercel.app/) returned HTTP 200 with six Binance charts of 60 one-minute candles each. No new deployment, production requests or private configuration inspection in 11.1. This does not establish today's alias mapping, region or runtime mode.

| Priority / finding      | Evidence and status                                                                                                                                                                                                                                                                                                                       | Risk / follow-up                                                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| High: public identity   | Confirmed: [GitHub About](https://github.com/lucaasmgva/pulse) uses `pulse-red-iota.vercel.app` and describes a simulated feed. README, recorded `PULSE_ORIGIN` and the last public check agree on `pulse-lyart-ten.vercel.app`. `next.config.ts` passes through an optional origin; layout uses it for metadata, not domain enforcement. | Wrong site or stale description. 11.2a: confirm effective origin, revision and aliases before proposing any external change. |
| High: live and HTTP 500 | Later 200 supersedes the earlier failure as the last observation; original server cause unconfirmed. Failure not reproduced in local fixture cases. The December 19 owner confirmation supersedes earlier pending redistribution notes.                                                                                                   | 11.2a: validate and cite the existing decision, not a new approval request. 11.2b: prove isolation independently.            |
| Medium: CSP coverage    | Confirmed `src/proxy.ts` matcher lists `/` and `/coin/:symbol` with nonce and mode-specific connections. Other documents not verified here.                                                                                                                                                                                               | 11.3: measure actual response coverage before drawing security conclusions.                                                  |
| Medium: chart evidence  | Confirmed `45492ee` shipped the previously local card change. Detail now opens automatically; historical click measurements are not current load timings.                                                                                                                                                                                 | 11.4 and 14.2: separate first paint from older experiments.                                                                  |
| Low: compiler           | `reactCompiler: true` is configuration only. The milestone 1 record identifies generated cache slots and reuse absent from the Button source. Current output unverified: generated chunks excluded from inspection.                                                                                                                       | 11.1: retain the dated proof, not a current transformation or speed claim.                                                   |

### Source map

- `src/app/layout.tsx` calls the cached `bootstrap()` in `src/features/feed/bootstrap.ts`. `mode.ts` checks the host and environment; interception and the demo cookie affect selection. Hosted production live requires both `PULSE_MODE=live` and `PULSE_REDISTRIBUTION_APPROVED=true`. `dashboard-server.ts` reads the snapshot; `dashboard-data.ts` decodes it. `/api/snapshot` provides refreshes.
- `src/features/feed/diagnostics.tsx` binds source-specific preferences and a shared session: `diagnostic-session.ts` for demo or `live-feed.ts` for live. `market.ts` evaluates accepted miniTicker events through `src/features/alerts/engine.ts` before message publication to the Zustand view in `market-store.ts`. Snapshots and candle reads are not alert inputs.
- `src/features/market/dashboard.tsx` feeds `price-card.tsx` from the initial snapshot and session; `screener.tsx` reads the same market view. `src/app/coin/[symbol]/page.tsx` resolves the route and metadata. `src/features/coin/detail.tsx` uses the shared session and separate candle history (`candles.ts`), not a price connection per chart.

### Documentation inventory and outstanding review

Original `README.md`: 42 headings and 21 inline links, including nine benchmark paths and no embedded Markdown images. Run commands from the repository root. Milestone entries below are historical; numbers, failed attempts and corrections belong to their original revisions. See [decisions](decisions.md) for rationale.

- 11.4: include initial detail HTML, SSR, progressive streaming, snapshot, hydration and request cost in first-render analysis.
- 14.2: map changes to affected benchmarks; require evidence of equivalence and approval before any reuse. Preserve mandatory experiments and statistical rigor.
- 15.2: evaluate source licensing. No tracked license file identified; no license selection inferred or file to add without an explicit choice.

## Execution: milestone 10

**Correction (15.2):** The walkthrough below is historical. Use the [local guided demo](release-readiness.md#guided-demo) for current controls; do not assume the public site starts in demo mode.

**Historical scope:** References below to deployed demo mode, failures and earlier test totals describe their respective runs. See the [later HTTP 200 observation and CI revision](#111-baseline) and [current local documentation evidence](#151-documentation-and-demo-captures). The cause of the earlier HTTP 500 remains unknown.

**Local evidence:** Uncommitted tree `20853d98672cba4313ba576db0099be02069edbf11a8d3818aca9cf9da32c4a2` (SHA-256 excluding README as below), based on `d08ff6b`, Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Frozen install, lint, typecheck, 87 Vitest tests, Next and Storybook builds, 69 Playwright tests across Chromium, Firefox and WebKit, and audit passed. One localhost Chromium live load: six HTTP 200 history responses, 60 SVG points per pair including NEO and QTUM, one WebSocket, no horizontal overflow at 360px. One desktop demo run of `node bench/lighthouse.mjs` (Calm, seed 42): home 100/100/100, detail 99/100/100; CLS 0.0013 and 0.0615 respectively, up from zero on detail. Script transfers 305945 and 404145 bytes, TTI 549 and 740 ms (manual comparison from report, no budget audit field). Not field metrics. Remote CI unverified for this change.

**Correction (2026-12-21):** The subsequent commit passed CI. The uncommitted fingerprint and the commit are different identifiers; see the [baseline](#111-baseline).
**Local evidence:** Uncommitted tree f9f6ddbc2a167a2d71a8b3c0dc4da80be0e37e6c43305357865869a2d4ba00cf (same SHA-256 method below), based on 146d013, Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Frozen install, lint, typecheck, 87 Vitest tests, build, 63 Playwright tests across Chromium/Firefox/WebKit, Storybook and audit (clean) passed. A localhost Chromium smoke against Binance showed 120 BTCUSDT candles at 1m and 5m without a Show chart click. Final mock tests also verify the live caption. One final desktop demo sample per route via node bench/lighthouse.mjs (Calm, seed 42): home and DEMO14USDT detail 100/100/100, CLS 0.0014 and 0 respectively. Earlier detail performance 93 and CLS 0.164 prompted a larger temporary placeholder. Not field data. Remote CI unverified; changes not deployed.
**Local recovery evidence (2026-12-19).** Uncommitted tree based on `82c84d2`, SHA-256 `c3912ecc1d7a259c2ffe301b199d4a11bd74ab1a66c97763add0498f0f5215b4` (sorted nonignored tracked and untracked paths except README, each path + NUL + file bytes). Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Frozen install, lint, typecheck, build, Storybook and 85 Vitest tests passed; audit clean (0). `pnpm e2e --reporter=list`: 63 passed across Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2, including demo axe scans and isolated mock REST/WS tests. An earlier WebKit run matched six demo cards during navigation; the corrected assertion waits for BTC and verifies only one card remains. The test process substitutes server REST without enabling a production mock endpoint.

One final Chromium smoke (`PULSE_MODE=live`, `next start -H 127.0.0.1 -p 34782`, real public data, no seed) returned HTTP 200, Connected/Fresh and 120 BTCUSDT candles per interval, with 1m and 5m events observed on one socket. An earlier run showed Unknown despite inbound frames; clock sampling now retries once on slow reads. This is not a sustained availability or latency guarantee. `node bench/lighthouse.mjs`, desktop demo, one final local sample per route: home and DEMO14USDT detail each 100/100/100 performance/accessibility/best practices, CLS 0.0013 and 0 respectively. The first detail run scored 78 performance (CLS 0.573); reserving space only until hydration replaced the permanent skeleton. Subprocess failures now count as failed attempts. These lab samples are not field INP. Remote CI, current deployment and redistribution clearance remain unverified.
**Demo walkthrough (≤ 3 minutes).** 0:00–0:30 open the deployed demo, observe six cards with snapshot prices and feed health showing Connected/Fresh. Toggle Burst (300 pairs in screener), search and sort. 0:30–1:00 click Details on a pair, inspect the automatic chart, switch interval, toggle 24 candles, observe streaming updates. 1:00–1:30 Prepare 99 and create an alert, Run crossing, observe the trigger announcement at 101 USDT while the market returns to 99. Edit, rearm and remove. 1:30–2:00 disconnect and reconnect, observe stale states and recovery. 2:00–2:30 switch themes, verify keyboard tab order, check 404 page. 2:30–3:00 run `pnpm test` to show 85 Vitest tests passing and point to E1–E4 results in the README.

### Milestone 10 evidence · 2026-12-19 (UTC-03:00)

**Correction:** The prior 45 browser tests did not exercise live initialization. A successful build did not establish that the deployed site worked. The last observed public response was HTTP 500; its server-side cause was not independently confirmed. This revision has not been deployed. Hosted WebKit persistence and remote CI remain unverified.

**Correction (2026-12-21):** A later public check at `45492ee` returned HTTP 200. This does not establish the cause of the earlier 500. See the [baseline](#111-baseline).

## Execution: milestone 9

### Milestone 9 evidence · 2026-12-19 (UTC-03:00)

Deployed demo at [pulse-lyart-ten.vercel.app](https://pulse-lyart-ten.vercel.app/). Verified with Playwright against the public URL: CSP present with `connect-src 'self'` only, no `unsafe-eval`, per-request nonce, OG title correct, themes functional, 404 page working. Binance probe successful from the development machine. Local gates passed on commit `e139fa3`: 85 Vitest, 45 E2E/axe, Lighthouse 100/100/100, Storybook build, audit clean. CI [passed for e7c7450](https://github.com/lucaasmgva/pulse/actions/runs/50407326878); `0697413` and `e139fa3` CI unverified at time of writing.

## Execution: milestone 8

### Milestone 8 evidence · 2026-12-18 (UTC-03:00)

Uncommitted worktree `655946d0cb9805f7cb7ad734423272446be9ebdaf2873ead7c2b4668a2b80c21` excluding README (E3 method). Local gates **passed**: frozen install, strict typecheck, Biome, 85 Vitest tests, Next and Storybook builds, audit clean exit 0. `pnpm e2e --reporter=list`: 45 passed in 1.3 min across Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2. Lighthouse 12.6.0 via `pnpm dlx` exit 0: both routes 100/100/100 with CLS ≤ 0.001. New axe test scans four states without violations. Correction: no retained evidence of a Narrator run; manual screen-reader verification remains pending. Remote CI **unverified** for this tree; the previous commit CI [passed for 44309a3](https://github.com/lucaasmgva/pulse/actions/runs/50054888551). Deployment, live probes and WebKit theme persistence remain pending.

## Execution: milestone 7

### Milestone 7 evidence · 2026-12-17 (UTC-03:00)

Uncommitted worktree `007c5974c1db75c8b14267647289bfc9062c17b11ec134f4fef0fa786d40d669` including local milestone 6, excluding README (E3 method). Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Local gates **passed**: frozen install, strict typecheck, Biome warnings as errors, 85 Vitest tests, Next and Storybook builds. Audit clean, exit 0. Correction: distinct React keys for the screener and alert panel prevent duplicate controls on navigation. Keyboard tests use accessible names for the new selects. Final `pnpm e2e --reporter=list`: 42 passed in 1.2 min across Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2, including axe scans, navigation outside favorites, edit, removal, restore, rearm, profile changes and mocked permission/delivery. No Binance traffic required.

Independent Chrome 158.0.8127.108 smoke on loopback: one keyboard sequence at each of 360x900 and 1280x900, Calm seed 42, trigger, themes, reload without a second announcement, removal and focus. Reviewed light and dark captures. Not a screen-reader or real OS delivery test. Remote CI **unverified** for this tree. Deployment, live probes and WebKit theme persistence remain pending.

## Execution: milestone 6

### E1 review and E4 - when to load the chart

Keep `message`. The three-policy equivalence replay still passes with the current validator. The previous proxy and Burst measurements below remain historical, not new timings after disabling JIT. E4 changes chart loading, not publication. No reproducible new evidence for switching to frame, a Worker or another chart library. Revisit after profiling the first open and if the expected feed changes.

Run `pnpm test`, then `node bench/chart.mjs` with the headed tab visible. Archive the printed JSONL before rebuilding. [20 raw trials](../bench/e4-2026-12-16.jsonl). Windows, Core i7-1355U, 15.68 GiB RAM, 1920x1080 at 60 Hz, Chromium 160.0.8195.19 at 1280x800, Node 26.14.0, pnpm 12.26.0. Isolated Next 16.5.2 production webpack build `0y3y3hE8EVRHSs1blM9Bk`, worktree `7b7df521a6c3ee460cc41de094dcf0d24893552eecffe54ebff4898881ccca4b` before the JSONL, using the E3 hash method. Five alternating runs per variant and profile with fresh browser contexts. Same DEMO14USDT detail, 1m, seed 42. Immediate requests the same chart module at client startup; both render on the same action. No benchmark switch ships in the application.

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

**Memory pending.** Additional visible Burst diagnostics on the normal Turbopack build (`pnpm start` on loopback, same Chromium and viewport, seed 42, 1m chart visible, no toggles). Sample CDP `Runtime.getHeapUsage.usedSize` after `HeapProfiler.collectGarbage`. One run with 15 s warmup, seven samples 12 s apart: 9810540 to 10615020 bytes. Another with 90 s warmup, seven samples 25 s apart: 10762844, 10913088, 10973668, 11075080, 11115408, 11142840, 11214732 bytes. Accepted counter 46000 to 121000. One document, 371 nodes, 1073 listeners and 120 bars throughout the second sample. Heap still rose; neither a plateau nor a leak is established. Compare retained objects with and without the chart before closing the memory hypothesis.

### E4 follow-up: first open and retention

**Correction:** the first-open miss above describes the original `next/dynamic` implementation. Keep Recharts and request its module directly on the button action. No hover, focus or route preload. The button retains focus while loading and offers retry on failure; closing unmounts the plot. The module can stay cached. Revisit if cold opens exceed the original 200 ms target on representative hardware.

Run `pnpm build` and `node bench/chart-probe.mjs` on the normal Turbopack build, not the webpack comparison above. Same hardware, browser, viewport, seed, market and profiles as E4. Fresh browser contexts, alternating profile order, five trials per profile per version, old build first. [Before](../bench/open-before-2026-12-16.jsonl) `HZoZ8PlSvc0rmpM0gLas_` and [after](../bench/open-after-2026-12-16.jsonl) `yzINmE_BKlfksLI2LOTk4`. Wait 500 ms after history readiness, click, close, wait 500 ms and reopen. Times from scripted click in ms, median [range]. Resource Timing measures the last new JS response; a MutationObserver records the figure and SVG path with data. The next sampled frame is not paint or INP.

| Metric                         |              Before |            After |
| ------------------------------ | ------------------: | ---------------: |
| Calm / first frame with curve  | 225.8 [213.0–256.5] | 64.9 [62.8–80.0] |
| Burst / JS response end        |    25.7 [22.5–36.4] | 17.5 [17.0–20.1] |
| Burst / figure mounted         | 210.5 [166.9–228.2] | 33.3 [30.3–36.2] |
| Burst / curve inserted         | 245.3 [205.8–261.7] | 67.3 [64.1–68.6] |
| Burst / first frame with curve | 246.7 [206.3–262.3] | 67.9 [64.6–69.0] |
| Burst / reopen                 |    17.1 [14.0–27.4] | 14.2 [13.2–15.9] |

**In one sentence:** Most of the observed improvement occurred between fetching the code and mounting the figure, not in the network transfer or drawing the line. The experiment does not separately identify module evaluation and React scheduling. Cold JS remained comparable (331789 vs 331754 decoded bytes). Local loopback timing does not predict a hosted cold load.

**E4 recheck.** [Repeat of the original protocol](../bench/e4-recheck-2026-12-16.jsonl), `node bench/chart.mjs`, webpack build `3UL6Yok-vUJcW-DJ_GObz`, same machine, browser, seed and 20 alternating trials, 6.001–6.015 s measurement windows. Calm accepted 30 items and Burst 3000 per window. Immediate / on-demand initial JS: 1396050 / 1051104 decoded bytes, 1396050 after opening either way. Comparing medians [range] in ms:

| Metric                  |        Immediate |        On demand |
| ----------------------- | ---------------: | ---------------: |
| Calm / first open       | 38.0 [35.5–42.2] | 65.2 [60.2–74.6] |
| Burst / first open      | 35.2 [33.5–37.5] | 71.3 [60.0–86.6] |
| Burst / interaction p95 | 18.8 [16.6–26.4] | 19.5 [17.0–28.5] |
| Burst / frame p95       | 17.7 [17.6–17.8] | 17.6 [17.5–17.7] |

**Retention review.** [Controlled runs](../bench/memory-2026-12-16.jsonl), `node bench/chart-probe.mjs --memory`, Turbopack `yzINmE_BKlfksLI2LOTk4`. Same local setup as the opening probe, Burst seed 42, 300 pairs, DEMO14USDT 1m, five rotating rounds per condition. Discard 20 s, then seven forced-GC readings over 60.185–60.251 s, 30000 accepted per window. An initial run stopped on a mount-state mismatch, cause unknown. The recorded rerun checks figure, curve and button together. Median heap growth in bytes [range]: closed 329712 [320352–384016], open 413276 [379848–937752], 30 cycles 1440716 [1423908–1466028]. Growth slowed: median second-half deltas 76696, 156584 and 202320 respectively. First-round snapshot comparisons showed the largest shallow-byte increase in V8 code in all three conditions, not proof of a particular retaining path. One open trial ended with two extra nodes and 145 extra listeners. All cycling trials ended with unchanged node and listener counts. An exploratory 100-cycle locator run increased CDP node counts while in-page clicks did not; the input method matters.

**Correction to memory pending:** [Short confirmation](../bench/quick-2026-12-16.jsonl), `pnpm build` then `node bench/chart-probe.mjs --quick`, Turbopack `LCXFJY8yopyRVFxctMutq`, same setup. Five fresh Burst contexts, ten warmup cycles each, four blocks of 25 in-page open/close actions, 3000 accepted per measured session. All 25 post-GC readings had 120 candles, no mounted plot, 277 nodes and 914 listeners. Weak references detected only the latest detached figure each time; one was still reachable at the check 800 ms after returning to the dashboard. Median heap increase was 711036 bytes [704664–721088]. The probe also retains weak-reference wrappers. No per-cycle accumulation of figures was observed; a heap plateau and absence of leaks are **not** established.

**In one sentence:** Keep Recharts on demand: the opening and frame targets now pass and there is no demonstrated chart-specific leak or proven replacement advantage. Reopen if retained plot counts scale with cycles, listener growth repeats after unmount, or a longer controlled comparison isolates sustained chart-specific growth.

### First delivery checklist · 2026-12-16 (UTC-03:00)

- **Verified locally:** demo dashboard, screener, detail, metadata/OG, local history, delayed snapshot, silent pair, interval changes, stale responses, reconnect and alert isolation. No Binance dependency or offline guarantee. Previous milestone CI [passed for 7e2891e](https://github.com/lucaasmgva/pulse/actions/runs/49940289880), superseding its earlier unverified status.
- **Local gates passed:** uncommitted tree `7837c8202a51e8dc97e03b4ac7e6cb9b7114db3ac7c9ba3b57caeda55f3dd7fa` including E4 results, excluding README. Frozen install, strict types, Biome, 81 Vitest tests, production Next and Storybook builds, `pnpm e2e --reporter=list` (33 passed, 50.4 s across Chromium, Firefox and WebKit). Audit clean, exit 0. **Remote CI unverified** for this worktree.
- **Verified in sampled states:** CSP, axe, keyboard and focus. Independent Chrome 158.0.8127.108 smoke at 360x800 and 1280x800 on `/` and `/coin/DEMO14USDT`, one sequence each, Calm seed 42, system preference, theme controls, cookies, server markup, reload and overflow. Reviewed light and dark captures. Not a screen-reader audit. WebKit theme persistence remains pending.
- **Local demo accepted with the measurement limits above.** E1–E4 documented. Final worktree `efe41031ea4ff144abc41941eb806b6bfeb1a5093d6bdf3f8ce46d30fe9cea01` (E3 hash method). Frozen install, typecheck, lint, 81 Vitest tests, Next and Storybook builds, 33 Playwright/axe cases (56.5 s) passed. Audit clean, exit 0. Chrome 158.0.8127.108 scripted walkthrough at 1280 and 360 px plus 27 E1, evaluator and market tests took 4.94 s combined excluding server and browser startup; this verifies the sequence, not a timed human presentation. Remote CI **unverified** for this uncommitted work. **Deployment pending separate approval:** confirm public origin for absolute OG links, hosted CSP and runtime compatibility before publishing. Live access, terms and calibration remain unverified.

**Three-minute walkthrough plan:** 0:00–0:40 cards, watchlist and Feed Health; disconnect and reconnect. 0:40–1:10 select Burst, search and sort without moving rows. 1:10–2:00 open a pair, show the chart, change interval and window. 2:00–2:30 compare E1 trigger identity and publication counts. 2:30–3:00 run `pnpm exec vitest run src/features/alerts/engine.test.ts src/features/feed/market.test.ts` to show the crossing and navigation tests.

## Execution: milestone 5

### E3 - conventional vs virtual table

Run `node bench/screener.mjs` after tests. Keep the Chromium window visible. Archive the printed JSONL before rebuilding. A separate Next 16.5.2 production webpack copy instruments both variants of the dashboard; it does not ship a baseline toggle. Windows, i7-1355U, 15.68 GiB, 1920x1080 at 60 Hz, 1280x800 headed Chromium 160.0.8195.19, Node 26.14.0, pnpm 12.26.0. Build `xC6xwrPTlXlks3hWVyfSi`, local SHA-256 `ba3912931441fe0d98c6c1579282e70245f803a47614b5355a972cabf614fbfb` (sorted tracked and nonignored untracked paths excluding README before adding results, path + NUL + bytes). [Raw trials](../bench/e3-2026-12-16.jsonl).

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

### Milestone 5 evidence, 2026-12-16 (UTC-03:00)

Uncommitted tree `9201b1a77d6a3ec0d9f40bf8688f918915ce61ee1e0b3f4b5d9aa6edd59d390d` including E3 results, same hash method as above. Local status: **failed** (independent Chrome smoke). Remote CI: **unverified**. Removed the temporary Next release-age exceptions after the cutoff. Frozen install, strict typecheck, Biome, 75 Vitest tests, production Turbopack build and Storybook build passed. Audit clean, exit 0. Correction: the first WebKit search assertion matched the previous rows before deferred rendering. Wait for exactly one result before checking identity. Final `pnpm e2e --reporter=list`: 24 passed across Chromium, Firefox and WebKit in 34.3 s, including axe scans, keyboard scrolling, focus, history and responsive checks. This is not a full accessibility audit.

Independent smoke: two script syntax failures before launch (encoding, then quoting). Chrome 158.0.8127.108 at 360 px then passed theme, cookie, server markup, overflow and reload assertions but logged a resource HTTP 404. URL and cause unknown. Stopped before the independent 1280 px run. Capture failed request URLs before remediation and repeat both widths after approval. Public probes, live validation and WebKit theme persistence remain pending.

**Correction — milestone 5 local acceptance: passed.** Chrome network logs identified the failed request as the implicit `/favicon.ico` lookup with no declared icon. The app now declares a local SVG through the App Router instead of suppressing resource errors. The keyboard test verifies the icon URL, HTTP 200 and SVG media type. Independent Chrome 158.0.8127.108 smoke against `pnpm start` on loopback (production, Calm seed 42, one fresh browser per width, 360x800 and 1280x800) passed: icon HTTP 200 before and after reload, system colors, keyboard focus, selected markers, cookies, server markup and no page overflow, console errors or HTTP errors observed.

Final uncommitted tree `ed940907640806c2a4e05b0e9833251236bccfcc47e3d74b001d1a9596a29cc8` (same method, excluding README). Frozen install, typecheck, Biome after formatting the E3 table, 75 Vitest tests, production Next and Storybook builds passed. `pnpm e2e --reporter=list` confirmed 24 passed across three browsers in 34.3 s, exit 0. Audit clean, exit 0. Remote CI: **unverified**. E3 measurements above refer to the earlier measured tree.

## Execution: milestone 4

### E1 and E2 - protocol and recovery

Run `pnpm test` first, then `node bench/run.mjs --cards` with the Chromium tab visible. If interrupted before another app build, use `node bench/run.mjs --cards --resume=experiment-XXXXXX` with the actual directory printed at startup. A normal Next build can clear the temporary directory; archive the JSONL first. Each complete row is appended and flushed. The runner checks for duplicate trials, invalid counts, inconsistent outcomes and changed inputs. The page retains the progress label while each measured React root is recreated.

Windows, Core i7-1355U, 15.68 GiB RAM, 1920x1080 at 60 Hz, Chromium 160.0.8195.19 headed at 1280x800, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 isolated production webpack build with React profiling. Measured worktree `ecf055d84d03597e89e2f353bcd39e7b37e8b506f64253822eeb3624bfde6c73`, build ID `pU37ZO4qVk-zsN65G3RO_`. Seed 42, one alert, 300 symbols, six real PriceCards in a benchmark grid, not the full dashboard. Calm smoke: 10 accepted items per policy. Five alternating rounds per configuration, fresh 5 s warmup discarded, 30 s measurement (29.999-30.016 s). E1 uses granular row selectors throughout. E2 uses a separate set of runs with fixed message publication and either entire-store or row subscriptions. The app selects open and close fields.

Correction: the first process stopped after 42 trials for an undetermined reason. Its saved prefix was verified byte-for-byte. The last eight trials reused the original build in a new browser session with a once-per-second progress label outside the measured root. Idle rAF p50/p95/p99 over 120 intervals changed from 16.7/18.7/66.6 to 16.7/17.0/17.3 ms. Session, instrumentation and machine noise limit comparisons. First four complete rounds alone also favor keeping message (priority median cost 44.45 ms vs 46.20 ms for frame). [Raw results, including both calibrations](../bench/cards-2026-12-16.jsonl).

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

### E2 - fixed message policy, independent trials

| Scenario / subscription | Selector calls   | Selector ms   | Copied slots | Renders/s per card | Commits/s | Profiler render ms/run |
| ----------------------- | ---------------- | ------------- | ------------ | ------------------ | --------- | ---------------------- |
| proxy broad             | 540              | 0.1           | 4530         | 1                  | 1         | 12.6 [10.1-13.8]       |
| proxy granular          | 296              | 0.3 [0.2-0.9] | 4530         | 0.32               | 0.43      | 7.1 [4.6-10.1]         |
| burst broad             | 1656 [1572-2352] | 1.2 [1-2]     | 24346        | 2.1 [1.87-4.03]    | 2.1       | 38.7 [31.2-41.6]       |
| burst granular          | 1322 [1290-1442] | 0.7 [0.4-0.9] | 24346        | 1.17 [1.08-1.52]   | 1.43      | 29.5 [15.2-47.8]       |

### Milestone 4 evidence, 2026-12-16 (UTC-03:00)

Final uncommitted tree `16eeda3db535ef89996723f509d56e60e34a2747f4e28e235bccb75720123822` using the milestone 1 method. Local frozen installation, typecheck, lint, 72 Vitest tests, production Next build, Storybook build, 18 Playwright/axe tests (three browsers, 31.2 s) and Chrome smoke at 360/1280 px passed. Audit clean, exit 0. Remote CI unverified. No new dependencies. Public probes, live data validation and WebKit theme persistence remain pending.

## Execution: milestone 3

### Milestone 3 evidence, 2026-12-16 (UTC-03:00)

Uncommitted tree SHA-256 `2134950d1c65a29c836fb595c3f24a40ae8efd1125a5af42bd5cb333dca64c8f` using the milestone 1 method. Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production. Local frozen install, strict typecheck, Biome, 63 Vitest checks, build and Storybook build passed. `pnpm e2e --reporter=list`: 12 passed in 24.4 s, one full run with two workers across Chromium, Firefox and WebKit. Demo seed 42, Calm and Burst; no public feed. No axe violations reported in scanned states; not a complete accessibility audit. Independent Chrome 158 smoke passed at 360 and 1280 px including keyboard, contrast and theme checks. Audit clean, exit 0. Remote CI unverified. Public probes and WebKit theme persistence remain pending.

Correction: the first Storybook preview inherited the same light background twice. Applying the theme at the document root fixed it. Checked all 11 static stories in Chromium at dark 760 px and light 360 px, with distinct computed backgrounds and no horizontal overflow; reviewed screenshots. Correction: the reconnect test initially expected freshness after 200 ms. Seed 42 updates other symbols first; DEMO14 returns at 5,000 ms from session start. The test now verifies stale state during that interval and a single new sample on recovery.

## Execution: checkpoint 2.6

### Protocol and coverage

Run `pnpm test` before `node bench/run.mjs` from the project root with Playwright Chromium installed. Leave the headed tab visible. Copy the printed JSONL file before rebuilding the app. The launcher builds a separate Next 16.5.2 production project with bundled webpack, using the same engine, catalog, normalized input, one alert and close selector per key (one alert total, on DEMO1USDT). No comparison UI or alternative scheduler is enabled on the product route. Controlled Vitest replay compared ordered accepted items, indexed rejections, trigger identity, candle output, final alert state and snapshots after draining. The 99/101/99 crossing fired at 101 before the frame. Counters reconcile retained changes, substitutions and no-ops.

Windows, Core i7-1355U, 15.68 GiB RAM, 1920x1080 at 60 Hz, Chromium 160.0.8195.19 via Playwright 1.66.0, 1280x800 viewport, Node 26.14.0, pnpm 12.26.0. Seed 42. Smoke: 2 s per policy, calm, 30 symbols, ten messages and ten accepted items each. Five rounds per cell with rotating policy and alternating scenario order, separate 5 s warmup discarded before each 30 s collection. Actual windows 30.001-30.016 s, no observed visibility interruption. No public probe: these are synthetic results only.

Both scenarios use 300 keys and 100 distinct keys per packet, starting at a seeded offset. Proxy: one packet per second, 30 messages and 3,000 items per run. Burst: ten packets at 5 ms spacing every 2 s, 150 messages and 15,000 items. Every run reached all 300 keys and accepted all scheduled items, with 2,700 or 14,700 repeat observations respectively. No rejects, no net no-ops, no pending keys after drain. Before drain only `frame` had pending keys: 100 proxy and 100-231 burst. Only burst `frame` replaced candidates (median 4,864, range 4,356-5,499). Synthetic volume changes can make a row change even when close is unchanged.

### Results - medians of five runs [min-max]

Rates use actual elapsed seconds, rounded. Latency uses the same monotonic browser clock at packet arrival and first store subscriber, per changed key using the last retained arrival. Nearest-rank percentiles per run, not pooled. Omitted values have no latency sample. Cost includes parsing, validation, evaluation, copies, synchronous subscriptions, timed frame flushes and instrumentation, excluding generator and scheduler wait. Selector time is the nested subscriber block, not additive. Very short intervals are sensitive to clock resolution. Full per-run data: [JSONL](../bench/e1-2026-12-16.jsonl).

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

## Execution: checkpoint 2.5

### Checkpoint 2.5 evidence, 2026-12-16 (UTC-03:00)

Uncommitted tree SHA-256 `1ec0c90ae21730bfb244671e611cd73e8dd35e03e596b454cfadbdf4f222d380` (milestone 1 method below). Windows, Node 26.14.0, pnpm 12.26.0, Next 16.5.2 production build. Reviewed lockfile additions: `@playwright/test` 1.66.0, `@axe-core/playwright` 4.14.1, Playwright runtime/core and axe-core. Frozen install, typecheck, lint, 55 Vitest checks and build passed. Audit clean, exit 0. Workflow parsed locally; remote CI unverified. Public probes remain pending; the Next age exception is still within its window.

`pnpm e2e --reporter=list`: one run, two workers, nine passed in 17.4 seconds. Three scenarios each in Chromium 160, Firefox 162 and WebKit 27.2. Demo controls covered seed 42 to 43, both profiles and recovery. Intercepted transport used a fixed synthetic pair and two connections. Keyboard checks covered Tab order, focus, theme selection and system preference. No violations reported by axe in the disconnected, recovered socket, light and dark states. This is not a complete accessibility audit or a screen-reader test.

Reviewed desktop and mobile captures across both themes. WebKit showed the temporary-theme notice: the choice applied but may not survive reload. The independent Chrome smoke passed once per width (360 and 1280 px), tabbing past the six demo buttons before checking theme focus, contrast, cookies and reload. A local HTTP check with the test header but without the server flag returned the demo.

## Execution: checkpoint 2.4

### Checkpoint 2.4 evidence, 2026-12-16 (UTC-03:00)

Uncommitted tree SHA-256 `ed644de84f5a9731d378c8afca867763f81dde8bcd0174830b32189e7f7f4cc6` using the milestone 1 method. Windows, Node 26.14.0, pnpm 12.26.0. Frozen install, typecheck, lint, `pnpm test` (55 passed, nine transport cases), Next 16.5.2 production build and Chrome smoke passed, one sequence per width. Audit clean, exit 0. Remote CI unverified. No new dependencies. Temporary Next exception still within its window.

Strict Mode: one isolated local Chrome 158.0.8127.108 headless run using React/DOM 19.3.1 development builds, the hook and transport with an injected fake socket. Mount under StrictMode, wait one virtual second and unmount: two setups, two cleanups, one dial, one close. Not a live connection or dashboard E2E.

Synthetic cadence: `node --input-type=module -`, import `createDemo`, run each profile once (seed 42, generation 1, 60,000 virtual ms), advance the clock by each requested wait, sort adjacent message intervals and take nearest ranks. 299 gaps per profile. Median/p95/p99 in ms: calm 200/200/200, burst 5/1955/1955. Proposed demo G with 50% margin over p99 rounded up to 100 ms: 300 ms calm, 3000 ms burst. These are scheduled times, not measured browser latency. The transport tests use independent fixed boundary fixtures: price age/G 800/1500 ms, candle age/G 1800/2400 ms. No demo candle cadence sample. Recheck in 2.6.

**Pending:** no authorization for public probes in the browser or deployment region. Live reachability, clock offset, latency, packet size, control responses and live thresholds remain unverified. No dashboard REST reads or live publication.

## Execution: checkpoint 2.3

### Checkpoint 2.3 evidence, 2026-12-15 (UTC-03:00)

Uncommitted tree SHA-256 `4d49ac629134b0eb61db3720862b085b0b84496a7fbee603cb2c7e75d6f6987f` (milestone 1 method below). Windows, Node 26.14.0, pnpm 12.26.0, Vitest 5.1.2. `pnpm test`: 46 passed, including nine market tests, no market network. One fixed replay per grouping starting at 99: 99, 101, 99 yielded the same three accepted prices, one trigger at 101 and final 99. One packet produced zero additional publications; three packets published 101 then 99.

Burst seed 42, generation 1, 300 pairs, four virtual seconds. One visible run: 20 changed packets of 100 items produced 20 store publications; immediate packet repeats caused none. One hidden run: 2,000 delivered and accepted, at most 300 pending keys. After repeated and unknown inputs and narrowing selection to one pair, one pending key remained and resume published once. Disposal left zero active, logical and pending keys. These are deterministic store assertions with simulated visibility, not React renders, commits, heap measurements or browser throughput.

Local checks passed: frozen install, strict typecheck, lint, tests, Next 16.5.2 production build and the milestone 1 Chrome smoke (one sequence per width). Audit clean, exit 0. Remote CI unverified, no commit or remote. The approved Next age exception remains within its window.

## Execution: checkpoint 2.2

### Checkpoint 2.2 evidence, 2026-12-15 (UTC-03:00)

Uncommitted tree SHA-256 `b090f3b525af02597fbb1b7f3d549b02ec64d26199f22b4c1438e2a6f29c9407` (milestone 1 method below). Windows, Node 26.14.0, pnpm 12.26.0, Vitest 5.1.2. `pnpm test`: 37 passed, including 14 alert cases. Fixed fixtures, no random seed or market requests. One replay per grouping: 99, 101, 99 in one packet and in three packets produced one trigger at 101 (event time 120001 ms) and a final price of 99 in both cases. Interleaved candles and REST data did not change the trigger. This verifies the domain contract, not browser scheduling.

Local checks passed: frozen install, typecheck, lint, tests, Next 16.5.2 production build and the milestone 1 Chrome smoke (one pass per width). Audit clean, exit 0. No dependency changes. Remote CI unverified; no commit or remote. The temporary Next age exception is still within its approved window.

## Execution: checkpoint 2.1

### Checkpoint 2.1 evidence, 2026-12-15 (UTC-03:00)

Uncommitted tree SHA-256 `f32cefce53937c812dd8bc6b4491bc605aaf333aeb837f56ac744b826b036981` using the milestone 1 method below. Windows 10.0.26200, Node 26.14.0, pnpm 12.26.0. Reviewed lockfile changes: Zod and Vitest 5.1.2 only as new direct dependencies; Vite 8.4.3 is a test peer, not the application builder. The milestone 1 age exception is still pending its cutoff.

`pnpm test`: 23 checks in two files, no market network. Seed 42, generation 1, four virtual seconds per profile, two matching runs plus a delayed replay and a seed 43 comparison. Counts below are per baseline run, not measured browser throughput or downstream acceptance.

| Profile | Pairs | Schedule                                       | Messages | Planned / delivered / validated items |
| ------- | ----- | ---------------------------------------------- | -------- | ------------------------------------- |
| calm    | 30    | One item every 200 ms                          | 20       | 20 / 20 / 20                          |
| burst   | 300   | Ten 100-item packets at 5 ms spacing every 2 s | 20       | 2,000 / 2,000 / 2,000                 |

Frozen install, strict typecheck, production build and the milestone 1 Chrome smoke passed (one sequence per width). Audit clean, exit 0. Workflow parsed locally with tests before build; remote CI unverified, no commit or remote. The simulator is not imported by the home page.

## Execution: milestone 1

## Local evidence (2026-12-15, UTC-03:00)

Uncommitted Windows 10.0.26200 tree, SHA-256 `6b0f68c8a6f3811903697887cb35273d2b7dbbae7d2cd072558178092643f660` (Git untracked nonignored paths in listing order excluding README, each path + NUL + file bytes). No remote SHA; CI unverified. Workflow YAML parsed and steps inspected locally. Clean frozen install, typecheck, Biome 2.6.11, production build and smoke passed. `git hook run pre-commit` passed on the picker in an isolated index. `pnpm audit`: clean, exit 0; not a guarantee against unknown issues.

**Compiler proof.** After `pnpm build`, run this in PowerShell and compare the function with the Button source:

```powershell
Get-ChildItem .next/static/chunks -Recurse -Filter *.js | Select-String -Pattern '.{0,480}"data-slot":"button".{0,110}' -AllMatches | ForEach-Object { $_.Matches.Value }
```

Turbopack chunk `2cg3ohokd7j0g.js` contained `j=(0,f.c)(11)` in Button. The generated function checks props and classes in slots 7-9, writes the JSX to `j[10]` and reuses `i=j[10]` on a hit. No such cache exists in source. Minified identifiers may change. This proves transformation, not a performance gain.

**Smoke procedure.** With `pnpm start`, visit `/` at 360x800 and 1280x800. Switch OS preference with System selected. Tab through Light, Dark, System; use Enter, Space, Enter. Inspect focus, check mark, pressed state, cookie and server HTML for each selection. Reload and inspect console and horizontal overflow. Stop the server.

Chrome 158.0.8127.108 headless, local production server, one complete sequence per width via DevTools Protocol, no market load or seed. Reviewed four screenshots. No overflow or hydration errors observed. Minimum sampled text contrast from computed colors converted to sRGB: 7.69:1 light, 9.22:1 dark (rounded down). Not a full accessibility audit, frame-by-frame flash measurement or cross-browser test. Correction: the first keyboard probe omitted Enter text and did not activate Light; corrected the input events and reran without changing the app.
