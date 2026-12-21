# Live data: Binance Spot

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
