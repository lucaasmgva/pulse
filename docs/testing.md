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
