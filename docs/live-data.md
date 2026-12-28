# Live data: Binance Spot

## Local depth

The local rules below describe the original 17.7 path. For the separate hosted policy see [Production depth](#production-depth). In 17.8 all live tests used local doubles: E4 deliberately keeps depth off, while the depth fixtures exercise price, kline and visible book subscriptions on one socket. No exchange or hosted latency was measured. The last traded price is not the best bid, best ask, midpoint or spread. Demo offers are simulated, never Binance orders.

17.7: the existing quote/chart clearance is not treated as depth approval. Depth is off by default. The server requires live selection, a loopback host, no Vercel environment and `PULSE_LOCAL_DEPTH=true`. Bind only to loopback. The demo cookie still wins. No production or preview activation. Revisit only after separate approval of source coverage, applicable rights and release. No new CSP host, REST book request or API key.

Checked the [Spot stream specification](https://developers.binance.com/docs/binance-spot-api-docs/web-socket-streams), [partial book payload](https://github.com/binance/binance-spot-api-docs/blob/master/web-socket-streams.md#partial-book-depth) and [market-only host](https://github.com/binance/binance-spot-api-docs/blob/master/faqs/market_data_only.md). The combined stream uses the lower-case symbol plus `@depth10` (nominally 1 second). Validate the stream name, generation, safe `lastUpdateId` and both decimal sides. At most ten levels per side; amounts and cumulative totals in base units, prices and spread in quote units. No inferred trades, alert inputs or continuous sequence requirement.

Age is local monotonic time since the last valid receipt, not exchange event time. After three seconds (one cadence plus two seconds of margin), report delayed on the next health sample, including when the first snapshot is missing after acknowledgement. Identical levels refresh receipt time without changing rows. Smaller IDs and conflicting duplicates do not refresh. Connection loss clears the book immediately; reactivation waits for a new snapshot. Hiding the panel withdraws depth only. Existing visibility and freeze/resume policy still applies.

## Production depth

17.7.1 adds a separate, default-off production path. The project owner confirmed coverage for public, read-only display of Binance Spot Top 10 depth in Pulse across the regions served and authorized this production rollout. This is an owner confirmation, not an independent license determination or a grant for downstream reuse. Recheck coverage if scope, audience, source or regions change.

The server requires `VERCEL=1`, `VERCEL_ENV=production`, `PULSE_MODE=live` and `PULSE_REDISTRIBUTION_APPROVED=true`. In addition, `PULSE_DEPTH_REDISTRIBUTION_APPROVED` records separate depth clearance and `PULSE_PUBLIC_DEPTH` controls rollout. Both require exactly `true`. These operator assertions do not verify rights or restrict aliases. Scope both to Production only. Preview never gets depth. The local switch cannot enable it on Vercel. The demo cookie wins even when all production gates pass.

For an authorized depth-only rollback, remove the rollout switch and redeploy the reviewed configuration. Verify fresh sessions show only the live chart and send no depth commands. Existing tabs must reload; this is not a remote socket kill switch.

## Decision and scope

**2026-12-19 — project owner:** confirmed that redistribution requirements were met for the existing public Pulse dashboard. The [original decision record](https://github.com/lucaasmgva/pulse/blob/45492ee52b6853014a9bc5dc00e6bf37b5f4d1fa/README.md#L59) supersedes earlier pending notes. This covers the recorded display of Spot quotes and charts, not a license for downstream reuse, resale or another product. No private documents are included.

**2026-12-21 — local review:** retain that decision for the recorded scope. The project owner is responsible for applicable rights and regions; the release operator needs separate authorization for each production action. This review authorizes neither publication nor a configuration change. If coverage cannot be substantiated for the effective use or region, recommend switching any active public instance to demo immediately and block new live publication until resolved.

## Source and use

Pulse identifies Binance as the live source and distinguishes simulated data. Preserve the source labels, applicable notices and “Informational only, not investment advice”. Do not imply endorsement. Respect access restrictions and rate limits; do not route around regional denials. No account, order or private user streams are used.

REST base: `https://data-api.binance.vision/api/v3/`. Requests are public GETs.

- Server: `exchangeInfo?symbolStatus=TRADING&showPermissionSets=false` supplies the catalog, filtered to eligible USDT pairs at bootstrap. `ticker/24hr?symbolStatus=TRADING&type=MINI` supplies prices. The same-origin `/api/snapshot?profile=calm` live refresh returns the aggregate ticker response, not just the six cards. Include this server relay in any redistribution review.
- Browser: `time` supports clock checks. `klines` supplies up to 60 one-minute candles per live card and normally 120 candles for the selected detail interval (1m or 5m). These reads never fire alerts.
- Browser stream: `wss://data-stream.binance.vision/stream?streams=!miniTicker@arr` reports changed markets. Only accepted miniTicker observations enter price crossing evaluation. Detail subscribes separately to `<symbol>@kline_<interval>` on the shared connection. Candle activity does not establish price freshness.

**Official references checked 2026-12-21:** [market data only](https://github.com/binance/binance-spot-api-docs/blob/master/faqs/market_data_only.md), [Spot REST](https://developers.binance.com/en/docs/products/spot/rest-api), [WebSocket streams](https://github.com/binance/binance-spot-api-docs/blob/master/web-socket-streams.md) and [Binance terms](https://www.binance.com/en/terms). The linked ADGM text, clauses 26–27 and 33.8, addresses IP scope and proprietary notices. Its limited IP license is not evidence of a public redistribution grant. This review did not independently establish the governing agreement, a specific attribution formula or a separate provider license. Public access without keys and attribution alone do not establish permission. Recheck applicable terms if use, audience, hosting region or source changes.

## Source selection at `45492ee`

These are code conditions, not observed environment values. See [mode](../src/features/feed/mode.ts), [bootstrap](../src/features/feed/bootstrap.ts) and [snapshot](../src/app/api/snapshot/route.ts).

- Without `PULSE_MODE=live`, live is unavailable. Outside Vercel only loopback host names (`localhost`, `127.0.0.1`, `[::1]`, optional port) qualify.
- With `VERCEL` set, `VERCEL_ENV=production` also requires exactly `PULSE_REDISTRIBUTION_APPROVED=true`. This branch does not verify a canonical hostname. `PULSE_ORIGIN` supplies metadata, not access control.
- Preview requires `VERCEL_ENV=preview`, `VERCEL_GIT_COMMIT_REF=preview/binance-live` and an exact `Host` match to `VERCEL_URL` ending in `.vercel.app`. Other hosted cases default to demo. Preview protection is an operational requirement, not proved by these checks.
- `pulse-demo=1` opts out. Removing it cannot enable an ineligible host. Bootstrap has a separate intercepted test path requiring `PULSE_E2E=1` and the test header. This source review is not a demo isolation test.
- Failed live bootstrap returns no snapshot after error or timeout (five-second budget). The user can retry or explicitly return to demo. Failed live refresh returns an error, not simulated prices. A chart fallback can use observed session samples, not fabricated history.

## Version and observations

The [baseline](development-log.md#111-baseline) ties Git `45492ee52b6853014a9bc5dc00e6bf37b5f4d1fa` to the successful [CI run](https://github.com/lucaasmgva/pulse/actions/runs/50525496183) and the recorded December 19 Vercel production deployment. The documented origin is `pulse-lyart-ten.vercel.app`; GitHub About pointed to `pulse-red-iota.vercel.app`. Do not assume the aliases serve the same build.

- **Browser:** earlier development-machine REST ping and socket opening succeeded. The December 19 public browser check saw HTTP 200 and six charts with Binance history. Neither proves continuous availability or a time-matched quote.
- **Runtime:** prior live snapshots were recorded at `d08ff6b`. No independent current server egress probe, effective execution region, active SHA, canonical alias or live mode was verified in 11.2a. A browser location or edge response is not a function region.
- **Only if separately authorized:** match existing deployment metadata, aliases and Git SHA to CI; confirm execution region from deployment configuration or runtime evidence. Check server snapshot and browser feed separately. Compare the same Binance Spot symbol and miniTicker close at the same event time, recording raw decimals, display precision, receipt time, age and clock uncertainty. Mark unmatched observations inconclusive. If metadata is insufficient, propose exposing only a short public SHA, not a new endpoint or environment dump.

## Contingency, not executed

1. If rights, regional access or source integrity fail, pause new live releases. With explicit operational approval, record the prior revision and configuration securely, set production `PULSE_MODE=demo` and deploy the approved revision. The browser opt-out alone is not a site-wide switch.
2. New sessions lose live prices and live alert coverage. Existing tabs may need a reload. Preserve separate source preferences; never replay missed crossings.
3. With verification approval, confirm the intended alias and revision, demo labels, usable home and detail views, and no Binance REST or socket attempts in server and browser evidence. Report missing visibility rather than claiming isolation.
4. Restore live only after the cause is resolved, scope and region are covered and rollback is explicitly authorized. Restore the reviewed configuration and revision, verify both production gates and repeat the version and source checks. Stay in demo if checks fail.
