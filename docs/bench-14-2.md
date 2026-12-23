# Publication, subscriptions and table evidence

## Findings

Input SHA-256 `a6551d1342568c6e44a0be5dc89a4550690baa60d585e722cda826d183c6f527`, recorded 2026-12-23 by the machine clock. Each comparison uses only its own session. No historical trial enters these estimates.

**E1 — keep message.** On the priority proxy, frame did not reduce the 30 publications. Median processing rose from 56.2 to 65.7 ms in the engine and from 50.8 to 58.7 ms with cards. Savings reached 20% in only 2/5 and 1/5 paired rounds, respectively. The differences between median p95s were +1.7 and +14.3 ms. Meeting that latency constraint alone does not justify switching. In Burst, frame reduced median publications from 150 to 56 (engine) and 55 (cards), but processing fell only from 210.7 to 195.8 ms and 179.9 to 172.8 ms. All queues drained. No inferred improvement in user experience.

**E2 — retain granular subscriptions for render isolation.** With identical copy counts, broad → granular cut median renders/commits from 180/30 to 58/13 on proxy and 516/86 to 246/49 on Burst. Processing instead rose from 49.1 to 60.2 ms and 150.7 to 178.3 ms. Synthetic interaction p95 moved in opposite directions (20 → 21.5 and 25.3 → 24.6 ms); the 666.2 ms broad proxy observation stays in the range. No consistent responsiveness win.

**Interruption:** One E2 batch exited 1 after trial 12, before the next header. Only `Error` survived output filtering; cause unknown. The unchanged session resumed at 13. No completed observation was replaced.

**E3 — keep virtualization.** Both series removed 95.5% of Burst descendants (3,315 → 150), exceeding 70%. In the original workload the median interaction p95 fell from 68.7 to 33.6 ms in Burst but rose from 26.3 to 28.4 ms in Calm. With favorites, Burst moved from 69.8 to 33.3 ms overall, yet the toggles alone went from 17 to 18.2 ms. This supports bounding DOM, not a faster favorite action. Do not subtract the two series to infer a marginal cost: they use separate builds and different action counts.

## Protocol

Base `2ed9e6e`, Windows 11 10.0.26300, i7-1355U, 60 Hz display. Node 26.14.0, pnpm 12.26.0, Next 16.5.2 webpack production copies, React 19.3.1 (profiling build for cards only), Playwright 1.66.0 headed Chromium 1280 × 800. One runner at a time. Each JSONL header identifies browser, screen, 120-frame calibration, timestamp, build and session. `fingerprint()` in `bench/session.mjs` hashes sorted input paths, NUL and bytes, excluding JSONL. Do not pool sessions. These are synthetic workloads, not field INP.

Seed 42, five rounds per condition. From the project root, run `node bench/run.mjs`, then separately with `--cards` and `--subscriptions`. Rotate variants and reverse scenario order each round. Exclude 2 s Calm probes and 5 s warmups; each trial is 30 s, proxy 100 items/s or Burst ten 100-item packets every 2 s. Compare frame against message on the priority proxy: require reproducible ≥20% processing savings, ≤20 ms added publication p95 and no material regression. Compare broad versus granular at fixed message policy. The Save toggle measures scheduling, not watchlist persistence.

Run `node bench/screener.mjs` then separately with `--favorites`. Alternate full and virtual order by round, Calm and Burst. Hold the variant for the document lifetime even when search changes the URL. Settle 2.3 s, observe at least 4.2 s: three cycles of search, clear, price sort, scroll down/up and pair sort, adding DEMO1 and removing it after each cycle only in the second series. Check pressed state and mounted row counts. Target ≥70% fewer table descendants in Burst. The DOM snapshot precedes actions. Frame and interaction summaries include the extra actions only in that series.

Use `--limit=N` for a bounded batch. Continue with identical flags and `--resume=experiment-XXXXXX` using the printed ID before rebuilding. Stop on invalid inputs, changed build, browser, display or median frame interval drift above 1 ms. Results are flushed per trial. Keep failures; never replace slow samples. Reproduce tables with `node bench/report.mjs` followed by the five raw paths in order on the measured tree.

Each cell is the median [min, max] of five trials, single value if constant. Times in ms. Within-trial percentiles use sorted rank ceil(p × n); no pooling. Flag values beyond 1.5 IQR using the same rank convention; retain all. Counts and processing times are per trial. `costMs` includes timed ingestion and deferred flush; `selectorMs` measures the synchronous subscription block for the engine and timed selector calls for cards, not an additive cost. `copied` counts references. `pending` precedes drain; `after` follows it. p50/p95 cover changed publications per key, not all accepted ticks. Renders sum six rows; commits and renderMs exclude initial mount. `interaction95` measures scheduled toggle to observed change, `latency95` action to observed table state; `favorite95` isolates the six toggles. Model/filter are cumulative, selections count reads. Profiling and timing probes add overhead.

## Results

### engine

[engine-experiment-JpWI3V.jsonl](../bench/engine-experiment-JpWI3V.jsonl) · AXSIZZkf2D7S-PHzo3fcy · 160.0.8195.19

| Condition     | messages | accepted | publications | replaced          | noops | pending        |
| ------------- | -------- | -------- | ------------ | ----------------- | ----- | -------------- |
| proxy item    | 30       | 3000     | 3000         | 0                 | 0     | 0              |
| proxy message | 30       | 3000     | 30           | 0                 | 0     | 0              |
| proxy frame   | 30       | 3000     | 30           | 0                 | 0     | 100            |
| burst item    | 150      | 15000    | 15000        | 0                 | 0     | 0              |
| burst message | 150      | 15000    | 150          | 0                 | 0     | 0              |
| burst frame   | 150      | 15000    | 56 [48, 61]  | 4685 [4336, 5328] | 0     | 231 [131, 266] |

| Condition     | after | copied               | evaluations          | selectorMs           | costMs               | p50            |
| ------------- | ----- | -------------------- | -------------------- | -------------------- | -------------------- | -------------- |
| proxy item    | 0     | 192150               | 900000               | 86 [64.2, 101.2]     | 179 [130.4, 228.5]   | 3.5 [2.6, 5.3] |
| proxy message | 0     | 4530                 | 9000                 | 1.1 [0.7, 1.2]       | 56.2 [50, 90.4]      | 1.6 [1.3, 2.4] |
| proxy frame   | 0     | 4530                 | 9000                 | 1 [0.5, 1.2]         | 65.7 [48.2, 105.8]   | 2.3 [1.9, 3.9] |
| burst item    | 0     | 983390               | 4500000              | 337.7 [195.8, 429.2] | 639.5 [383.1, 777.4] | 2.4 [1.3, 2.5] |
| burst message | 0     | 24346                | 45000                | 4.7 [3.1, 5]         | 210.7 [152.3, 237.6] | 1.1 [0.8, 1.2] |
| burst frame   | 0     | 13363 [11995, 14285] | 16800 [14400, 18300] | 1.9 [1.6, 4.9]       | 195.8 [160.9, 310.9] | 2.7 [2.1, 3.9] |

| Condition     | p95               |
| ------------- | ----------------- |
| proxy item    | 7.6 [6.1, 9.6]    |
| proxy message | 4.8 [3.1, 7.4]    |
| proxy frame   | 6.5 [5.1, 11.8]   |
| burst item    | 5.1 [3.5, 6.7]    |
| burst message | 3.1 [1.8, 3.6]    |
| burst frame   | 15.8 [14.1, 15.9] |

Outlier flags: proxy item costMs r1=228.5; proxy item costMs r5=130.4; proxy item p50 r1=5.3; proxy item p50 r5=2.6; proxy frame costMs r3=105.8; proxy frame p50 r3=3.9; proxy frame p50 r4=1.9; burst message selectorMs r5=3.1; burst message costMs r5=152.3; burst message p50 r5=0.8; burst frame selectorMs r3=4.9; proxy frame p95 r2=11.8; burst message p95 r1=3.6; burst message p95 r5=1.8; burst frame p95 r3=14.1.

### cards

[cards-experiment-1yYiF5.jsonl](../bench/cards-experiment-1yYiF5.jsonl) · WCa9OcVq-VPjBoC_vUEwS · 160.0.8195.19

| Condition     | messages | accepted | publications | replaced          | noops | pending        |
| ------------- | -------- | -------- | ------------ | ----------------- | ----- | -------------- |
| proxy item    | 30       | 3000     | 3000         | 0                 | 0     | 0              |
| proxy message | 30       | 3000     | 30           | 0                 | 0     | 0              |
| proxy frame   | 30       | 3000     | 30           | 0                 | 0     | 100            |
| burst item    | 150      | 15000    | 15000        | 0                 | 0     | 0              |
| burst message | 150      | 15000    | 150          | 0                 | 0     | 0              |
| burst frame   | 150      | 15000    | 55 [54, 57]  | 4759 [4599, 5107] | 0     | 231 [100, 266] |

| Condition     | after | copied               | evaluations          | selectorMs        | costMs               | p50               |
| ------------- | ----- | -------------------- | -------------------- | ----------------- | -------------------- | ----------------- |
| proxy item    | 0     | 192150               | 18116                | 8.5 [6.1, 9.3]    | 94.6 [85.5, 121.6]   | 2.2 [1.8, 2.4]    |
| proxy message | 0     | 4530                 | 296                  | 0.2 [0.1, 0.3]    | 50.8 [49.6, 88.3]    | 1.6 [1.4, 2]      |
| proxy frame   | 0     | 4530                 | 296                  | 0.4 [0.2, 0.7]    | 58.7 [36.1, 73.2]    | 15.4 [12.1, 15.8] |
| burst item    | 0     | 983390               | 90476 [90398, 90486] | 27.5 [26.1, 28.3] | 304.1 [294.6, 316]   | 1.3 [1.2, 1.3]    |
| burst message | 0     | 24346                | 1380 [1366, 1400]    | 0.6 [0.3, 0.9]    | 179.9 [143.5, 183.9] | 1 [0.9, 1]        |
| burst frame   | 0     | 13019 [12804, 13399] | 760 [744, 764]       | 0.4 [0.2, 1.3]    | 172.8 [166.8, 238]   | 8 [6.4, 8.3]      |

| Condition     | p95             | renders        | commits     | renderMs          | interaction95      | frame95           |
| ------------- | --------------- | -------------- | ----------- | ----------------- | ------------------ | ----------------- |
| proxy item    | 4.1 [3.4, 6.9]  | 58             | 13          | 5 [4.2, 9.2]      | 31 [16.7, 47.1]    | 17.4 [17.1, 18.3] |
| proxy message | 3.2 [2.2, 9.9]  | 58             | 13          | 8.1 [4.8, 24.6]   | 23.4 [21.9, 101.7] | 17.2 [17.2, 19.8] |
| proxy frame   | 17.5 [16.4, 20] | 58             | 13          | 9.9 [6.5, 18.4]   | 22.3 [18.6, 74.5]  | 17.4 [17.1, 17.8] |
| burst item    | 3 [2.9, 3.3]    | 238 [199, 243] | 46 [40, 47] | 12.6 [11, 16.5]   | 25.1 [23.1, 35.7]  | 17.1 [17.1, 17.5] |
| burst message | 2.7 [1.9, 2.8]  | 240 [233, 250] | 48 [46, 49] | 19.9 [17.8, 22.2] | 20.3 [19.9, 59.5]  | 17.3 [17.2, 18.6] |
| burst frame   | 15.3 [14.3, 16] | 209 [207, 219] | 42 [40, 44] | 21.5 [19.2, 26.3] | 24.7 [22.3, 46.3]  | 17.4 [17.2, 18]   |

Outlier flags: burst frame publications r3=54; burst frame publications r5=57; proxy message selectorMs r1=0.1; proxy message selectorMs r4=0.3; proxy message costMs r4=88.3; proxy message p50 r4=2; proxy frame costMs r1=36.1; proxy frame costMs r4=73.2; proxy frame p50 r3=12.1; burst item evaluations r1=90398; burst item selectorMs r3=26.1; burst message costMs r5=143.5; proxy item p95 r2=6.9; proxy item renderMs r3=9.2; proxy item frame95 r4=18.3; proxy message p95 r4=9.9; proxy message renderMs r4=24.6; proxy message interaction95 r4=101.7; proxy message frame95 r4=19.8; proxy frame p95 r4=20; proxy frame renderMs r3=18.4; proxy frame interaction95 r4=74.5; burst item renders r1=199; burst item interaction95 r1=35.7; burst message renderMs r3=17.8; burst message interaction95 r1=59.5; burst message frame95 r2=18.6; burst frame commits r3=44.

### subscriptions

[subscriptions-experiment-rOi0AB.jsonl](../bench/subscriptions-experiment-rOi0AB.jsonl) · syoqH7vRsk0ziE1uLrXmP · 160.0.8195.19

| Condition      | messages | accepted | publications | replaced | noops | pending |
| -------------- | -------- | -------- | ------------ | -------- | ----- | ------- |
| proxy granular | 30       | 3000     | 30           | 0        | 0     | 0       |
| proxy broad    | 30       | 3000     | 30           | 0        | 0     | 0       |
| burst granular | 150      | 15000    | 150          | 0        | 0     | 0       |
| burst broad    | 150      | 15000    | 150          | 0        | 0     | 0       |

| Condition      | after | copied | evaluations       | selectorMs     | costMs               | p50            |
| -------------- | ----- | ------ | ----------------- | -------------- | -------------------- | -------------- |
| proxy granular | 0     | 4530   | 296               | 0.1 [0, 0.2]   | 60.2 [47.1, 94.1]    | 1.9 [1.3, 2]   |
| proxy broad    | 0     | 4530   | 540               | 0.4 [0.2, 0.4] | 49.1 [39.4, 60]      | 1.3 [1.2, 1.8] |
| burst granular | 0     | 24346  | 1392 [1336, 1412] | 0.7 [0.6, 1.1] | 178.3 [131.1, 217.6] | 1 [0.6, 1.1]   |
| burst broad    | 0     | 24346  | 1932 [1848, 2016] | 0.7 [0.3, 1]   | 150.7 [147.6, 185.9] | 0.9 [0.8, 1]   |

| Condition      | p95            | renders        | commits     | renderMs          | interaction95     | frame95           |
| -------------- | -------------- | -------------- | ----------- | ----------------- | ----------------- | ----------------- |
| proxy granular | 2.9 [2.3, 6.6] | 58             | 13          | 8.5 [4, 14.3]     | 21.5 [19.6, 32.6] | 17.1 [17, 18.3]   |
| proxy broad    | 2.6 [2.3, 3.3] | 180            | 30          | 12.6 [12.2, 14.2] | 20 [18, 666.2]    | 17.2 [17.1, 18]   |
| burst granular | 2.3 [1.6, 2.7] | 246 [218, 256] | 49 [44, 51] | 19.1 [16.8, 27.6] | 24.6 [21.6, 56.5] | 17.9 [17.2, 19.6] |
| burst broad    | 2.1 [1.7, 2.9] | 516 [474, 558] | 86 [79, 93] | 27.2 [24.3, 31.5] | 25.3 [19.6, 35.6] | 17.2 [17.1, 18.2] |

Outlier flags: proxy granular costMs r1=94.1; proxy granular p50 r2=1.3; burst granular evaluations r1=1336; burst granular p50 r3=0.6; proxy granular p95 r1=6.6; proxy granular frame95 r1=18.3; proxy broad interaction95 r1=666.2; proxy broad frame95 r1=18; proxy broad frame95 r2=17.1; burst granular p95 r4=1.6; burst granular renders r1=218; burst granular commits r1=44; burst granular commits r3=51; burst granular renderMs r5=27.6; burst granular interaction95 r5=56.5; burst granular frame95 r4=19.6; burst broad p95 r1=2.9; burst broad p95 r5=1.7; burst broad interaction95 r1=35.6; burst broad frame95 r1=18.2.

### screen

[screen-experiment-Tw5FSL.jsonl](../bench/screen-experiment-Tw5FSL.jsonl) · CbXb91TWqsBbck7JE3AxD · 160.0.8195.19

| Condition     | dom  | model             | filter         | selections           | accepted    | frames         |
| ------------- | ---- | ----------------- | -------------- | -------------------- | ----------- | -------------- |
| calm full     | 345  | 3.6 [2.7, 3.9]    | 0.4 [0.2, 3.5] | 2219 [2097, 2279]    | 21 [21, 22] | 253            |
| calm virtual  | 150  | 3.1 [2.5, 3.3]    | 0.5 [0.2, 0.7] | 1492 [1487, 1516]    | 21 [21, 22] | 252 [249, 253] |
| burst full    | 3315 | 18.4 [12.9, 30]   | 0.9 [0.8, 2.9] | 24223 [23762, 24562] | 2000        | 236 [232, 241] |
| burst virtual | 150  | 16.5 [14.4, 20.5] | 1 [0.7, 1.7]   | 1589 [1589, 1592]    | 2000        | 253 [244, 253] |

| Condition     | frame95           | latency95         |
| ------------- | ----------------- | ----------------- |
| calm full     | 19.3 [19.1, 19.6] | 26.3 [21.1, 30.1] |
| calm virtual  | 19.5 [19.2, 20.2] | 28.4 [25.7, 32]   |
| burst full    | 26.6 [23.6, 35.1] | 68.7 [61.9, 98.7] |
| burst virtual | 19.9 [19.7, 27.7] | 33.6 [26.3, 34.1] |

Outlier flags: calm full filter r5=3.5; calm full selections r5=2097; calm full accepted r2=22; calm virtual model r2=2.5; calm virtual selections r1=1516; calm virtual accepted r1=22; calm virtual frames r1=249; calm virtual frames r4=253; burst full model r3=30; burst full filter r3=2.9; burst virtual filter r5=1.7; burst virtual selections r5=1592; burst virtual frames r1=244; calm virtual frame95 r2=20.2; burst full latency95 r2=98.7; burst virtual frame95 r1=27.7; burst virtual latency95 r5=26.3.

### favorites

[favorites-experiment-25XwDg.jsonl](../bench/favorites-experiment-25XwDg.jsonl) · OlqkFfeXzFJ4ygJ2Ri2xY · 160.0.8195.19

| Condition     | dom  | model             | filter         | selections           | accepted    | frames         |
| ------------- | ---- | ----------------- | -------------- | -------------------- | ----------- | -------------- |
| calm full     | 345  | 3.3 [2.4, 4.2]    | 0.3 [0.2, 0.5] | 2216 [2131, 2283]    | 21 [21, 22] | 253 [248, 253] |
| calm virtual  | 150  | 3.1 [2.3, 9.7]    | 0.4 [0.3, 4.5] | 1492 [1490, 1516]    | 21 [21, 22] | 253 [240, 253] |
| burst full    | 3315 | 21.8 [15.5, 23.2] | 1.2 [0.6, 2.2] | 23874 [23116, 24833] | 2000        | 232 [225, 237] |
| burst virtual | 150  | 16.6 [11.1, 36]   | 0.9 [0.8, 2.9] | 1592 [1589, 1894]    | 2000        | 252 [245, 254] |

| Condition     | frame95           | latency95         | favorite95        |
| ------------- | ----------------- | ----------------- | ----------------- |
| calm full     | 18.8 [18.3, 22.2] | 31.2 [23.3, 35.4] | 17.3 [16.1, 18.4] |
| calm virtual  | 19.2 [18.5, 29.2] | 27.6 [22.4, 41.5] | 17.3 [16.7, 17.7] |
| burst full    | 30.7 [25.3, 34.6] | 69.8 [56.2, 97.4] | 17 [16.2, 44.5]   |
| burst virtual | 21.1 [20.3, 24.9] | 33.3 [19.4, 53]   | 18.2 [17.2, 23]   |

Outlier flags: calm full accepted r5=22; calm virtual model r5=9.7; calm virtual filter r4=4.5; calm virtual selections r3=1490; calm virtual selections r4=1516; calm virtual accepted r4=22; calm virtual frames r1=240; burst virtual model r5=36; burst virtual filter r4=2.9; burst virtual selections r1=1894; burst virtual frames r5=245; calm full latency95 r3=23.3; calm full latency95 r5=35.4; calm virtual frame95 r1=29.2; calm virtual latency95 r1=22.4; calm virtual latency95 r4=41.5; calm virtual favorite95 r1=17.7; calm virtual favorite95 r5=16.7; burst full frame95 r2=25.3; burst full latency95 r5=97.4; burst full favorite95 r5=44.5; burst virtual latency95 r1=19.4.
