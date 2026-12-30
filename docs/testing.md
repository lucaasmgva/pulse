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
pnpm exec vitest run bench --testTimeout=5000
pnpm build
pnpm storybook:build
pnpm exec playwright install chromium firefox webkit
pnpm e2e --project=chromium --max-failures=1
pnpm e2e --project=firefox --max-failures=1
pnpm e2e --project=webkit --max-failures=1
git diff --check
```

[Pulse checks](../.github/workflows/ci.yml) runs on pushes and pull requests. It installs browsers with `--with-deps`. Audit is separate: distinguish registry failure from a clean result, and triage findings by severity, exposure and mitigation. Typecheck generates Next route types before strict TypeScript checks. Biome treats warnings as errors.

The benchmark subset is already in `pnpm test`. Run each browser separately with the existing 240-second limit. Playwright starts five loopback servers: Demo 31725, Live fixtures 31726 and 31737 (local depth), and production fixtures 31738/31739 (depth allowed/denied). Reserve 31727–31728 for isolated server probes too. Browser interception alone cannot check server requests. Chromium, Firefox and WebKit exercise keyboard navigation, themes, responsive layouts and axe. Automated assertions cannot confirm speech; see the [manual checks](#186-stability-and-accessibility).

## 18.7 Candidate audit

2026-12-29 UTC, Windows, Node 26.14.0, pnpm 12.26.0, local Demo production build `XGCKGBzrJL95OHB0lL1OG`. Base `46368af2a63b038cf1563a9ba8701d9cc3d46347`, 31 tracked changes at build time (`git diff --binary HEAD` SHA-256 `154751555dbf2ac7f0d309837399a5c57e2999cfe0158773987cebc0c83e3967`), plus untracked `src/features/coin/history-access.ts` SHA-256 `e77c8ad0b40c5347a91ff6cd356bdd1fe09bd784b925990ceab9ffdc02fd9b37`. Later changes are documentation and gallery only. Local artifacts in `%TEMP%/pulse187-20261228235015/`, not published or guaranteed permanent. See [acceptance matrix](release-readiness.md#187-acceptance-matrix).

- Frozen install, audit (no known vulnerabilities reported), typecheck, lint, build and Storybook passed. Existing browsers were installed. Vitest: 169 application tests and 15 benchmark tests in 21 files. The separate three-file benchmark run repeated those 15.
- 80 Playwright cases per engine: Chromium 3.1 min, Firefox 2.6 min, WebKit 2.5 min. Chromium initially timed out in Demo recovery (`diagnostics.e2e.ts:24`); Firefox initially timed out during contextual alert creation (`alerts.e2e.ts:31`). Both exceeded 30 seconds and stopped at the first failure. Full reruns passed unchanged. Root causes unconfirmed; see `chromium/`, `firefox/` traces and `chromium2.out`, `firefox2.out`, `webkit.out`.
- All three engines passed axe, [isolation](../e2e/isolation.e2e.ts) and [Live](../e2e/live.e2e.ts) checks. Positive controls recorded blocked browser REST and WebSocket attempts and a blocked server snapshot. Unapproved production stayed in Demo with zero detected Binance attempts on both sides, including SSR, routes, metadata and OG. Separate server fixtures exercised authorized depth and chart-only behavior. This is not a blanket traffic guarantee outside the exercised paths.
- Local browser rehearsal: filter DEMO14, star, open detail, switch to 5m, return, verify watchlist, prepare 99, create and run crossing, verify trigger at 101, switch to Burst, disconnect and reconnect. No real notifications. See `gallery2.log`; the initial capture wait was too short for ten samples per card and is preserved in `gallery.log`.

## Capture recipe

Start the production Demo on loopback port 31851. Use the pinned Chromium, fresh profiles, reduced motion and Calm seed 42. Set Light and Dark explicitly at 1440 × 900 and 390 × 844. Install the Playwright clock at 2026-01-01 00:00 UTC and pause it before navigation. Wait for hydration, fonts and `Snapshot checked`, then advance 55 simulated seconds with `runFor`. Before capturing Home at the top of the page, verify that the footer still says `Snapshot checked`, all six charts are interactive and each card has at least ten observations. Check for a 3 × 2 desktop grid, no loading indicators and no horizontal overflow. If any check fails, stop and investigate rather than crossing the 60-second replay boundary.

For detail views, use DEMO14 Line 1m/120, Candles 1m/24 with Home then ArrowRight, and 5m/24 with the book visible (select Order Book on mobile). Save viewport captures as WebP. The separate 1280 × 960 Dark detail PNG is from the guided demo before switching to 5m. These are UI captures, not timing evidence.

Earlier gallery recipe: after `pnpm build`, start the demo with `pnpm start -H 127.0.0.1 -p 31851`. Use a fresh browser profile at `http://127.0.0.1:31851`, not an existing watchlist. Use Calm, seed 42, reduced motion and dark system appearance. Wait for hydration, the accepted-item count to advance, fonts to load and layout to settle.

- Select Dark at 1280 × 1000. Wait for at least ten observed samples on every card before capturing the overview. Select Light and capture again. Switch to Dark and capture a 360 × 800 viewport.
- In a fresh 1280 × 960 session, let the feed advance, then choose **Refresh rankings**. Capture the entire section containing `#screener` with signed changes and table rows visible, not just its heading.
- In Price alerts, use **Prepare 99 → Create alert → Run crossing**. Capture the region after one trigger at 101, with the final price back at 99.
- Open `/coin/DEMO14USDT` and wait for the chart line to draw. Capture the detail viewport. Stop the server when finished.

Use Playwright page and locator screenshots without animations. The sequence is reproducible, not the exact clock or tick in each image. Refresh the [gallery](architecture.md#demo-gallery) when the interface changes.

## 18.6 Stability and accessibility

Local Windows 10.0.26300, i7-1355U, Node 26.14.0, pnpm 12.26.0, Chromium 160.0.8195.19. Production build `zwopY0PZcYJeTO05o_xuq` from `46368af2a63b038cf1563a9ba8701d9cc3d46347` plus local changes: pre-documentation binary diff SHA-256 `ae4d549ff1d5dfb508707dcdaf9c429c7ec42ab6f4216d4f26cbcbf3e8e4e83d`, untracked history-access SHA-256 `e77c8ad0b40c5347a91ff6cd356bdd1fe09bd784b925990ceab9ffdc02fd9b37`. Local scripts, raw data, snapshots of accessible trees, screenshots and logs in `%TEMP%/pulse186-20261228215404/` (not shipped). Earlier Demo `pre.jsonl` and isolated focus builds are excluded from the final duration.

**Accessibility.** Run `node "$env:TEMP/pulse186-20261228215404/access.cjs" repeat` from the root with a new output name. Local six-pair Live double, touch-enabled Chromium, reduced motion, 390 × 844, wide 1440 × 926, CSS zoom 2 at 768 × 900. Light, Dark and System (light OS). Six axe scans per theme: 503, recovered Home, OHLC, compact book, alerts and zoom. No violations in 18 scans; incomplete checks including contrast still need human review. Accessible snapshots are not spoken output. Keyboard traversal exercised watchlist, retry, chart inspection, arrows, Home/End, tabs, alert setup, search and return; touch and some keyboard steps targeted controls directly. Wide resize focused the book wrapper. The last Create alert control scrolled clear of the dock in all three zoom probes, with zero page overflow. CSS zoom did not preserve the prior row's viewport position; this is not a native zoom test. No observed mutations in existing status/alert/live regions during three 4.1 s book windows with one-second ticks. This does not measure actual speech or newly mounted regions.

**Manual follow-up (not run).** On a physical phone, navigate with touch and VoiceOver or TalkBack. On desktop use native 200% zoom and a screen reader. In both themes follow a failed card through retry, inspect the recovered graph, search, open detail, switch chart/book and return. Check focus and contrast against the dock, reach the final alert action, listen for one alert and verify ordinary ticks do not interrupt reading.

**Local gates.** Frozen install, typecheck, lint, build, Storybook, audit and 184 Vitest cases including 15 benchmark tests passed. Use Vitest, not `node --test`, for these files. `pnpm e2e --project=<engine> --max-failures=1`: Chromium, Firefox and WebKit each passed 80/80. Firefox initially missed the first mobile polyline within 5 s. WebKit initially passed 80 but exceeded 240 s during teardown. Neither recurred on a full rerun; causes unknown. No timeout changes. No remote CI or production verification.

**Demo.** `node bench/stability.mjs`, seed 42, headed 1280 × 800, `demo.jsonl`. 1,806.5 s through end census, 5 min warmup then six 250 s cycles, eight slots at 31.25 s. Odd cycles forced GC, even natural. Decimal MB in chronological order within each group:

| Slot       | Forced                | Natural               |
| ---------- | --------------------- | --------------------- |
| Burst Home | 11.82 / 14.54 / 15.19 | 17.70 / 15.78 / 16.23 |
| Detail     | 12.78 / 13.63 / 14.29 | 16.33 / 21.53 / 22.98 |
| Hold       | 11.94 / 13.52 / 14.19 | 30.27 / 38.72 / 34.38 |
| Home       | 13.70 / 15.14 / 16.20 | 15.41 / 27.36 / 27.29 |
| Reconnect  | 14.02 / 15.31 / 16.12 | 39.92 / 18.78 / 23.90 |
| Calm Home  | 13.40 / 14.57 / 15.37 | 14.99 / 15.60 / 15.88 |
| Detail     | 12.05 / 13.20 / 13.86 | 22.27 / 15.75 / 18.65 |
| Home       | 11.98 / 13.16 / 13.79 | 13.67 / 14.02 / 14.50 |

All eight forced positions grew, also seen before the focus changes. Calm returns held 1,549 nodes, 421/423/423 listeners, one interval. Detail used two intervals. Zero sockets, errors or transfer-based cache candidates; the latter is not a query count. Census shallow bytes 17,002,503 → 20,300,955, including code +2,765,208 and native +1,306,060 before offsets. Grouped snapshots do not prove ownership or rule out a leak. After census, native hide/freeze/resume/show preserved time origin. Separate `node bench/two-tabs.mjs`: stale writes rejected, reload and reapply passed, one announcement per tab, no notification calls or replay. Not a simultaneous-write guarantee.

**Live double.** From the repository root run `node "$env:TEMP/pulse186-20261228215404/live.cjs"` without `--smoke`, then use `report.cjs` with the generated JSONL basename. `live-1798510222472.jsonl` ran 1,801.2 s. Combined with Demo: 3,607.7 s in two sequential sessions, not one continuous renderer. Local six-pair fixture, one-second BTC and ETH price ticks, synthetic depth and REST candles, subscription ACKs rather than streaming candle payloads. Five minutes of warmup including a BTC round trip, discard at 150 s, baseline at 300 s. Six 210 s cycles, odd forced and even natural. Then four minutes of Home without interaction, feed still active. Sample targets in seconds within each cycle; decimal MB:

| Offset and state                                       | Forced                        | Natural                       |
| ------------------------------------------------------ | ----------------------------- | ----------------------------- |
| 25 BTC 5m Candles, 1440 px                             | 10.78 / 12.38 / 13.22         | 14.64 / 15.54 / 16.07         |
| 45 book, 390 px                                        | 10.22 / 11.75 / 12.46         | 12.21 / 12.80 / 13.19         |
| 70 reconnect                                           | 10.19 / 11.76 / 12.28         | 12.53 / 13.05 / 13.39         |
| 90 Home after Line, 1m and wide resize                 | 11.07 / 12.17 / 12.86         | 12.71 / 16.20 / 17.78         |
| 115 ETH                                                | 11.44 / 12.43 / 13.06         | 15.08 / 20.01 / 14.69         |
| 145 BTC via Home                                       | 11.58 / 12.60 / 13.20         | 13.34 / 14.11 / 16.99         |
| 180 Home                                               | 11.64 / 12.35 / 13.21         | 13.25 / 13.52 / 14.64         |
| 210 Home                                               | 11.57 / 12.55 / 13.09         | 13.36 / 14.38 / 14.52         |
| Rest at minutes 27–30, natural then forced each minute | 12.78 / 12.80 / 12.81 / 12.82 | 13.97 / 13.35 / 13.54 / 13.87 |

59 readings including warmup and paired rest samples. Seven opens, six closes, peak one active socket, 143 commands, no duplicate subscribe or late fixture delivery detected. Home samples had only the price stream; detail samples had three streams. Mounted cache probe (private React internals, not a global retention count): six queries on Home, one in detail, one observer each. Forced rest readings matched baseline: 868 nodes, 448 attached elements, 398 listeners, nine intervals and 13 timeouts. Post-GC heap remained above the 9.87 MB baseline. Census shallow bytes grew by 3,488,366 through minute 27, including code +2,782,624 and native +493,414. The next three minutes added 47,304 bytes, including code +42,160. No accumulating active resource identified; grouped data cannot exclude slower retention. Recheck if comparable idle counters drift.

**Dock clarification.** The 768 px zoom check measured reachability, not fixed positioning. Separate `dock.cjs` checks at 390 × 844 confirmed a fixed bar starting at y=779 and the last control ending at y=481.5 after scrolling to the bottom in all three themes. Hit tests passed with no horizontal overflow.

## 18.5 Entry and interaction

Local only, Windows 10.0.26300, i7-1355U, Node 26.14.0, pnpm 12.26.0, Chromium 160.0.8195.19. Compare an isolated archive of `46368af2a63b038cf1563a9ba8701d9cc3d46347` (base, build `2nPhzk9TU3NK04ctwD53D`) with the same HEAD plus 18.1–18.4 (pre, `fw5XjXygbB0BMZ8Lmnngr`, tracked diff `6b6bc50392f9ab3b7f1270b2003204b9e82f3943fc87e8565712e607e675127b`, new history-access SHA-256 `e77c8ad0b40c5347a91ff6cd356bdd1fe09bd784b925990ceab9ffdc02fd9b37`). No runtime experiment retained or separate post build. The historical 17.8 tree below is neither baseline.

Follow [E4](bench-14-3.md#protocol) and [17.1](#171-detail-baseline), including demo Burst's switch-only exception. Real clock, seed/offset 42, demo and loopback live without depth, five rotated rounds per tree, fresh headed contexts, warm via blank, one foreground tab. Base first, not interleaved. Each: 40 valid trials, zero failed, 140 samples, calibration 16.6–16.7 ms. Local `%TEMP%/pulse185-20261228165932/`: `base/raw.jsonl` (47e11293-4093-4fd1-98a8-a4b2e5e4c445), `pre/raw.jsonl` (05c43413-acd4-4dc6-aefa-e10b7934e8c9). Run `node bench/entry-report.mjs <raw.jsonl>` for full conditions and retained 1.5 IQR flags. Medians [min, max], nearest ranks, constant if no range. Delta is candidate minus base. Lab frames and DOM observations, not field INP.

| Scenario / unit                      | Base                     | Candidate                | Delta         | Decision / raw file              |
| ------------------------------------ | ------------------------ | ------------------------ | ------------- | -------------------------------- |
| Live Calm 360 Home / cold / warm CLS | .00592 / .00546 / .00587 | .00592 / .00546 / .00587 | 0 each        | Below .10, raw.jsonl             |
| Live Calm 360 cold curve frame ms    | 797.7 [292,865]          | 545.9 [298.3,901.4]      | -251.8        | Retain tails, raw.jsonl          |
| Same warm ms                         | 524.3 [157.2,578.1]      | 222.8 [155.9,576.1]      | -301.5        | No causal claim, raw.jsonl       |
| Same link ms                         | 341.5 [98,682.2]         | 177 [104.4,385.6]        | -164.5        | Still crosses 200, raw.jsonl     |
| Demo Calm direct keyboard 390 ms     | 1278.9 [968.2,1911.8]    | 936.3 [900.9,1846.8]     | -342.6        | Includes polling, usable.jsonl   |
| Same 1440 ms                         | 997.2 [915.3,1404]       | 954.4 [839.7,1303]       | -42.8         | Includes polling, usable.jsonl   |
| Home JS transfer / decoded B         | 316935 / 1108793         | 318806 / 1113407         | +1871 / +4614 | Over 311000 / 1092000, raw.jsonl |
| Direct without extra book B          | 417388 / 1446023         | 419277 / 1450711         | +1889 / +4688 | Over 409000 / 1424000, raw.jsonl |
| Direct with demo book B              | 422455 / 1456294         | 424424 / 1461254         | +1969 / +4960 | Same review, raw.jsonl           |
| Incremental plot B                   | 100453 / 337230          | 100471 / 337304          | +18 / +74     | Over 99000 / 332000, raw.jsonl   |

All links over 200 ms: 27/40 vs 20/40; p95 409.3 vs 388.9 ms, worst 682.2 vs 2256.6 ms (candidate demo Burst 360 round 5). Sample frame p95 over 25 ms: 75/140 vs 62/140. Over 200 ms for reopen 0 vs 0, interval 1 vs 1, window 0 vs 2 of 480. Base demo Calm 1280 link shifts reached .21966, not a direct document score. Candidate worst across samples .03237. Variability and separate runs preclude sustained speedup claims. Warm script transfer zero. Largest shared candidate chunks by decoded bytes: Zod marker 394920, QueryClient/transport/detail controls 240075, React DOM 229528, Next markers 167070. Whole files, not individual library costs. No plot or book table in Home's resource list (check `recharts-line` and `Offers, not` against `.next/static/chunks`). Demo wide link adds 5147 / 10543 B beyond plot.

Separate headless checks from each corresponding root: `node <stage>/usable.cjs` then `node <stage>/poll.cjs` (five alternating trials per width each, fresh output paths). MutationObserver and keydown timestamps in `poll.jsonl`: candidate slider insertion to Home key medians 67 / 80.9 ms (390 / 1440), including polling and dispatch, max 412.5. Key to selected index and UTC tooltip medians 2.3 / 2.3 ms vs 1.6 / 2.1; candidate range 1.5–3 ms. Observation and automation add latency; do not subtract across runs.

From candidate root `node <evidence>/trace.cjs pre`: five 360×800 headless Calm rounds per depth setting, E4 doubles, 2100 ms settle. See `pre/{false,true}-{1..5}-{home,cold,warm}.json`. Without depth Home/cold/warm CLS .00605/.00553 [.00480,.00553]/.00594; depth enabled .00605/.00538/.00577. No book stream on Home or hidden mobile tab. Dock links moved during hydration; removal of loading text moved candle status up 28 px; chart button changed at mount. No font cause established. After opening the book and resizing to 1440×926, large .789 and .266 shifts had recent input. Separate from document CLS. Four synthetic Line/Candles toggles per round with one or two depth updates per sequence: next frame after target SVG 54.2 [43.7,94] ms, p95 81.1, `resizeLog` includes .00651 shifts per toggle.

Separate instrumented copy `tCW8CeRrN96GFugL7PNEn`: add browser-only performance marks at Board, Plot and OrderBookPanel function entry, build and run `node <evidence>/isolate.cjs`. `isolate.log` records [Board, Plot, book] deltas [0,0,1] in 25/25 depth-to-DOM windows. Board mounted on Home only; three runs had an additional Plot invocation outside those windows. This is not a count of React commits. No instrumentation shipped.

## 17.8 Integrated review

Local only: `c50ceca` plus the uncommitted first-frame and compact spacing fixes and regression test. Build `mISIYiwGxJpQk3BJ7WtSt`, Windows 10.0.26300 x64, i7-1355U, Node 26.14.0, pnpm 12.26.0, Chromium 160.0.8195.19. No hosted request, CI or deployment check for these edits. The runner clock differs from the IDE date; identify runs by build and UUID.

| Checkpoint    | Local result and evidence                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 17.1          | Pass: 38 baseline hashes verified, `f768f45`, matched E4 and capture protocols below.                                                                                                             |
| 17.2          | Pass: SVG shares Recharts scales and UTC cursor; geometry, gaps, doji and closed revisions covered by unit tests.                                                                                 |
| 17.3          | Pass: `diagnostics.e2e.ts` and `live.e2e.ts`, 1m/5m, 24/120, pointer, touch, keyboard, rolling inspection and no style-only refetch.                                                              |
| 17.4          | Pass: exact decimal model, invalid input, deterministic book and replay; see model evidence below.                                                                                                |
| 17.5          | Pass: 72 story captures, long values, empty sides and failure states, 48 scoped axe checks.                                                                                                       |
| 17.6          | Pass after corrections: first-frame and narrow transitions, tabs, focus, resizing, favorites, alerts, search and return.                                                                          |
| 17.7 / 17.7.1 | Pass with doubles: stale ACKs, rejection, timeout, rapid selection, reconnect, independent health, no residual depth, positive and negative deployment fixtures and demo isolation on both sides. |
| 17.8          | Local checks passed. Review findings below are not field measurements or release approval.                                                                                                        |

Frozen install and audit (no known vulnerabilities), `pnpm typecheck`, `pnpm lint` (133 files), `pnpm test` (161), `pnpm exec vitest run bench --testTimeout=5000` (15, not added to the unit total), demo `pnpm build`, `pnpm e2e --project=<browser> --max-failures=1 --reporter=list` (68 each in WebKit, Chromium and Firefox), `pnpm storybook:build`. No threshold changes. The local metadataBase warning remains.

### Matched measurements

Repeat the [17.1 protocol](#171-detail-baseline) unchanged, including the demo Burst exception. Final E4 `160aab98-27ac-4cb4-b111-4bed2c7798ef`, 5 batches, 40 valid trials, no failed rows, calibration 16.6–16.7 ms. Calm/Burst seed 42, separate demo and simulated live, no depth on the ordinary live double. Demo Calm medians in ms (five each); cold/warm refer to browser cache. Readiness proxy is the later of 120 rows and curve frame, not keyboard readiness or INP.

| Width | Cold / warm / link    | Change from 17.1 (ms)    | CLS Home / cold / warm      |
| ----- | --------------------- | ------------------------ | --------------------------- |
| 360   | 361.4 / 181.1 / 103.9 | −151.1 / −135.0 / −107.7 | 0.00869 / 0.02800 / 0.03252 |
| 1280  | 326.2 / 178.7 / 103.5 | −142.4 / −201.5 / −59.1  | 0.01238 / 0.01828 / 0.01828 |

Link frames above 200 ms: 0/40 vs 19/40 before. No sample frame p95 above 25 ms (140 samples). Do not infer a sustained speedup: the two earlier builds had 1 and 3 slow links. Separate real-clock headless keyboard test (five per width): 390 median 289.9 [257.5, 615.3] ms (+3.6); 1440 median 306.6 [265.6, 318.4] (+31.0). Includes polling. Simulated live Calm 360 cold and warm CLS still 0.15950 vs 0.16869 before. Investigate mobile shifts, keyboard tails and byte costs in M18.

JS transfer / decoded bytes: Home 316,870 / 1,108,651 (+1,439 / +3,978); cold detail 417,323 / 1,445,881 without the extra demo book chunk, 422,390 / 1,456,152 with it. Chart chunk 100,453 / 337,230. Warm external script transfer zero. All three byte review budgets were already exceeded. Home includes detail controls and depth transport markers in a shared chunk, but not the SVG plot or book table chunks. No Home depth subscription. Marker checks cannot assign all shared bytes to a feature.

### Additional views and recovery

Five rotated trials per row, four Home → DEMO14 → Home cycles per fresh context. Same paused Calm seed 42 clock as captures, Dark, reduced motion. Chromium CDP task and layout + style time during selection and 2.5 simulated seconds, not React-only cost. Nearest-rank median per trial then across trials. Heap is the median paired fourth minus first return after forced GC. One history read per entry, no extra style reads or sockets over 100 demo cycles.

| Width and view      | Task ms | Layout + style ms | Heap change KiB |
| ------------------- | ------: | ----------------: | --------------: |
| 390 Line control    |   12.40 |              0.79 |        +1867.68 |
| 390 Candles         |   28.96 |              2.98 |        +1781.18 |
| 390 book only       |   14.02 |              1.93 |        +1771.20 |
| 1440 Line + book    |   15.72 |              1.13 |        +1829.75 |
| 1440 Candles + book |   37.74 |              3.72 |        +1767.26 |

Heap grew in controls too. Four returns cannot establish a leak or a plateau; extend the run and inspect retained objects in M18. No historical baseline for new views. Earlier paused-clock script counters read zero and were discarded; final panel traces use CDP network events, not E4 byte accounting.

The first local build `0dGGoDFeHKZHPQb5yT-ls` showed 1280 demo Calm cold CLS 0.21207 vs 0.01193 in 17.1. The chart shrank from 1,168 to 801 px after tabs appeared. A layout effect now reserves the column before paint. Intermediate build `TUDvTDQblbmKeu23pFNGs` measured 0.01866. WebKit then reported chart top 709 px against the existing <700 test (also 1/5 repeats); the trace showed stale text, not proof of a cause. Compact gaps now save 12 px. Original test passed 10/10 on the final build; ten separate probes measured 669 px. An early capture hit connection refused; the rerun waited for listening ports, not a longer measurement window.

### Evidence and limits

Local artifacts under `%TEMP%/pulse178-c50ceca`: root and `final/` are diagnostic builds, **`review/` is the accepted build**. `review/report.txt` retains 1.5 IQR flags; `comparison.json` pairs mode/profile/width/path with median, minimum, maximum, nearest-rank p95 and signed median difference in original units. Raw `entry-*.jsonl`, `usable.jsonl`, `panels.jsonl` and logs stay local. From the repository root run the saved `probe-ready.cjs`, `usable-ready.cjs`, `panels.cjs`, `ui/visual.cjs`, `zoom/visual.cjs` and `stories/visual.cjs` with Node sequentially in fresh evidence directories, not over originals. `compare.cjs` and `summarize.cjs` read the resulting files. Compare `demo-{390,1440}-{light,dark}-{home,detail}.png` with `%TEMP%/pulse171-f768f45` at 390 × 844 and 1440 × 926.

Light/Dark/System: 360, 390, 768, 844 × 390 landscape, 1280 and 1440, 30 integrated captures, nine scoped axe scans. CSS zoom 200% at 1280/1440 adds 12 scans. No reported violations or horizontal document overflow. Emulation and CSS zoom are not physical devices or native browser zoom; manual screen-reader testing is unverified. The fixed dock can overlay content in tall mobile element screenshots; scroll to inspect the full plot and spread. Recheck on devices in M18.

[Demo: 1440 px simultaneous candles and book](images/m17-demo-1440-candles.png) · [Demo: 768 px mirrored book](images/m17-demo-768-book.png). The two captures are different observations, not synchronized quotes.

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
