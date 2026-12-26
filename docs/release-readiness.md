# Pulse release readiness

Draft only. The local starting point is `4afe620`. Neither a successful rehearsal nor CI proves which revision a public address serves.

## Guided demo

Allow **2:50** plus ten seconds of margin. These are cues, not a measured speaking time. Before starting, follow [Run locally](../README.md#run-locally) in demo mode. Open a fresh browser profile with no saved rules or favorites. Use a new profile for a repeat; do not clear a user's data.

| Time      | Action                                                                                                                              | What to show                                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Start at **Market overview**. Point out **Demo**, **Calm** and **Seed 42**.                                                         | Six cards show simulated prices. A connected feed does not mean every pair just traded.                                                                                                      |
| 0:20–0:45 | In **Search pairs**, enter `DEMO14USDT`. Select the star named **Favorite DEMO14 / USDT**.                                          | One of 30 markets matches. The star becomes selected.                                                                                                                                        |
| 0:45–1:10 | Open **DEMO14 / USDT** from that row. Wait for the **1m** chart, choose **5m**, then **← All markets**. Clear the search if needed. | The interval changes and the chart is visible. The card's **Watchlist DEMO14 / USDT** star is still selected.                                                                                |
| 1:10–1:55 | In **Price alerts**, press **Prepare 99**, **Create alert**, then **Run crossing** with Enter.                                      | DEMO1, not DEMO14, moves 99 → 101 → 99. All three items are accepted. One rule triggers at 101 against 100. Focus returns to **Prepare 99**. Show 99 in the table before switching profiles. |
| 1:55–2:25 | Choose **Burst**. Show the unfiltered screener and **Accepted items**.                                                              | 300 markets, with the counter advancing. In [E3](bench-14-2.md#screen), virtualization cut Burst descendants from 3,315 to 150. That bounds the DOM, not the time to toggle a favorite.      |
| 2:25–2:50 | Select **Disconnect**, then **Reconnect**.                                                                                          | **Disconnected** and **No recent updates** give way to **Connected** and **Fresh**. Accepted items resume. The triggered rule has not fired again.                                           |

If the source is not Demo or the seed is wrong, restart in a fresh local demo session. Do not pass off a live interruption as a simulation. [Screenshots](architecture.md#demo-gallery) are a labeled fallback, not a successful run.

## Draft release notes

Search and star markets, inspect 1m and 5m candle closes, and create browser-local price alerts. Pulse checks accepted prices in order before updating the screen. The deterministic simulator can reproduce crossings and connection gaps without an exchange. Binance Spot support is conditional on [source configuration and availability](live-data.md).

This documentation update changes no application behavior. Informational only, not investment advice.

| Milestone             | Evidence                                                                                                                                                                      | Limit or outstanding risk                                                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 11 · Data boundaries  | [Demo isolation](development-log.md#112b-isolation-checks), [freshness](development-log.md#114-freshness-and-traffic)                                                         | Fixtures cannot establish current hosted access.                                                                                             |
| 12 · Interface        | [Cards and charts](development-log.md#122-cards-and-charts), [forms](development-log.md#123-screener-and-alert-forms)                                                         | Screen reader speech remains unverified; use the [manual checklist](development-log.md#144-stability-and-accessibility).                     |
| 13 · Market workflows | [Watchlist](development-log.md#131-catalog-watchlist), [search](development-log.md#132-market-search), [alerts](development-log.md#133-contextual-alerts)                     | Missed events cannot be replayed. Concurrent tabs can announce twice or race on simultaneous edits.                                          |
| 14 · Measurements     | [Replay](development-log.md#141-correctness-before-performance), [E1–E3](bench-14-2.md), [E4](bench-14-3.md), [stability](development-log.md#144-stability-and-accessibility) | 32/40 detail navigations exceeded 200 ms in the lab. Heap growth remains unattributed. The long session predates later UI and storage fixes. |
| 15 · Presentation     | [Captures](development-log.md#151-documentation-and-demo-captures), [local checks](development-log.md#152-release-rehearsal)                                                  | External validation and publication are separate decisions.                                                                                  |

## Identity and version

At the 15.2 review, [GitHub About](https://github.com/lucaasmgva/pulse) described a simulated feed and linked to `pulse-red-iota.vercel.app`. The README and [earlier public check](development-log.md#111-baseline) used `pulse-lyart-ten.vercel.app` (`45492ee`, 2026-12-19).

**15.3 update:** About now links to the [verified production address](https://pulse-lyart-ten.vercel.app/). For the chart fix, the fallback candidate is `6479317`, the [live revision tested before the fix](development-log.md#153-external-verification). It streamed both intervals but logged sizing warnings. Restoring it could restore those warnings. Confirm deployment availability and configuration compatibility before release. No traffic switch was tested.

Updated About text describes capabilities, not a promise of hosted live access:

> Real-time crypto dashboard built with Next.js and TypeScript, with Binance market data, browser-local price alerts, deterministic simulation and reproducible benchmarks

No local or origin tags were listed. The private package has no version, and no release policy was found in the reviewed project files. Consider `v1.0.0` only if the owner adopts it as the first stable product version and a fresh tag check still shows it is unused. V4.3.1 identifies the specification. No source license was detected; do not claim a reuse license or infer one from market-data permissions.

## Publication and rollback checklist

1. Before any release, identify the accepted commit, its passing CI run, the prior working deployment and corresponding configuration. Keep configuration values private. A push to main can deploy automatically. Without a verified rollback target, hold publication.
2. Stop promotion on source mislabeling, demo exchange traffic, broken home/detail routes or missed or duplicated crossings in a single tab. For documentation alone, propose a corrective commit. For a runtime regression, request approval to restore the last verified deployment and compatible configuration. Never move tags or rewrite history.
3. If live access is unsafe or unavailable, follow the [demo contingency](live-data.md#contingency-not-executed) with separate approval. Do not clear browser storage or invent events during the gap.
4. After an authorized rollback, verify the served revision, source and route smoke checks, then confirm the crossing in isolated local demo. If verification fails, keep publication on hold and record the failure.

This checklist does not authorize a rollback, configuration change, tag or release.
