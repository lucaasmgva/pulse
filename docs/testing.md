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
- In a fresh 1280 × 960 session, capture the entire section containing `#screener` with table rows visible, not just its heading.
- In Price alerts, use **Prepare 99 → Create alert → Run crossing**. Capture the region after one trigger at 101, with the final price back at 99.
- Open `/coin/DEMO14USDT` and wait for the chart line to draw. Capture the detail viewport. Stop the server when finished.

Use Playwright page and locator screenshots without animations. The sequence is reproducible, not the exact clock or tick in each image. Refresh the [gallery](architecture.md#demo-gallery) when the interface changes.
