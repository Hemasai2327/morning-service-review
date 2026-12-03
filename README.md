# Morning Service Review

[Open the live dashboard](https://morning-service-review.onrender.com/). The free Render instance can take 50 seconds or more to wake after inactivity.

## Run it

From the repository root with Node 22+ and npm installed, run:

```sh
npm start
```

Open [the dashboard](http://127.0.0.1:4173/). On first start, npm installs the locked dependencies and builds the client. The Node HTTP server serves the API and the React/TypeScript page on the same port. The bundled usage snapshot makes each review reproducible.

After startup, run `npm test` for the unit and API suite. Run `npm run test:e2e` for the browser check. It downloads Playwright’s bundled Chromium and starts a separate test server on a temporary port.

## What the page answers

- **Which services need attention?** The opening cards summarize the selected fleet. The alert names the service to inspect, and the chips and sortable table show how its peers are doing.
- **How bad is it?** The alert estimates extra failed requests. Select **Inspect** for request volume, error rate and p95 latency alongside their baselines. The table’s error rate covers the selected range; the alert’s current rate covers the final week of the analysis window.
- **When did it start, and is it getting worse?** The alert gives an onset date and trend. Daily charts for error rate, p95, requests and cost let the lead inspect individual days. The vertical marker shows onset; shading on the reliability charts shows the threshold.

Service, dates, search and repair mode travel in the URL. Expand **Data quality** to see the evidence behind the totals.

## What it found

Search was the only critical service. Both error rate and p95 began a sustained rise on October 22, 2026, and the error trend was still worsening at the end of the snapshot. Search failed on 2.70% of 1,564,182 requests in the final seven days, against a pooled baseline of 0.62%. Latest p95 reached 1,389 ms against a baseline median of 250.5 ms. That corresponds to about 32,444 excess failures in the final week and 35,358 since onset. [Inspect search locally](http://127.0.0.1:4173/?service=search).

## Data issues and what I did

The cleaner reads 241 raw observations and returns 240 usable ones. With repairs enabled, all eight services cover all 30 days. Each fix has evidence and a stable ID. “Reversible” means the dashboard’s repair switch can change that decision. The source file stays intact. [Raw dataset](data/service-usage.json) · [Cleaner](core/clean.ts)

| Defect                          | Evidence                                                                                                                                                  | Action                                                                                     | Reversible |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------- |
| Missing latency, Oct 5          | media-resize reported null p95, 56,975 requests and 584 errors                                                                                            | Keep traffic and errors; omit latency.                                                     | No         |
| Negative cost, Oct 9            | search reported −$130.28                                                                                                                                  | Treat as a possible refund and exclude from spend.                                         | No         |
| Exact duplicate, Oct 12         | Two payments-api rows each reported 92,895 requests, 280 errors, 167 ms p95 and $92.04                                                                    | Count one observation.                                                                     | No         |
| Missing latency, Oct 15         | auth-api reported null p95, 179,434 requests and 425 errors                                                                                               | Keep traffic and errors; omit latency.                                                     | No         |
| Service casing, Oct 19          | One source row used `Payments-API`                                                                                                                        | Trim and lowercase before grouping.                                                        | No         |
| Conflicting attribution, Oct 19 | The row with 588,035 requests, 46 ms p95 and $147.03 scored 1.51 against web-gateway and 49.02 against payments-api. Gateway had no observation that day. | Assign to web-gateway. With repairs off, drop this row and show gateway coverage of 29/30. | Yes        |

The cleaner builds service profiles from unambiguous observations using log request volume, latency and cost per request. Reassignment requires a unique nearest service with an empty slot that day and a distance at least three times smaller than the labelled service’s distance.

## How detection works

The analysis window is the last 14 days of the selected range, or the whole range when shorter. Its baseline includes every dataset day before the window. The default window is October 17–30 and its baseline is October 1–16. A week-over-week comparison would include October 22 in the comparison week, when search was already degrading.

- **Baseline and onset.** A service needs seven baseline days. For error rate and p95 independently, a day is bad above the larger of `median + 3 × scaled MAD` and `1.5 × median`. Scaled MAD is 1.4826 times the median absolute deviation. Onset is the first day of a run of three bad observations. A null latency neither adds to nor interrupts a latency run.
- **Severity.** A sustained breach puts a service on watch. It becomes critical when its final-week error rate or latest available p95 reaches twice its respective baseline. Error rates pool counts as total errors divided by total requests.
- **Impact and trend.** For each day, expected failures equal requests times the pooled baseline error rate. Sum positive daily excesses to estimate impact. A worsening trend requires both a positive final-week regression slope and a higher mean error rate in the last three days than in the preceding four.

## API

All five endpoints use GET and return JSON. Invalid query parameters return HTTP 400 with an error message and the field name.

| Endpoint                                      | Local example                                                                     |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| Health and dataset bounds                     | [Health](http://127.0.0.1:4173/api/health)                                        |
| Service names, regions and coverage           | [Catalog](http://127.0.0.1:4173/api/services)                                     |
| Filtered headline, alerts and comparison rows | [Search brief](http://127.0.0.1:4173/api/brief?service=search)                    |
| Daily values, thresholds and onset            | [Search series](http://127.0.0.1:4173/api/services/search/series)                 |
| Cleaning evidence and record counts           | [Audit with repairs disabled](http://127.0.0.1:4173/api/data-quality?repairs=off) |

## Tests

| File                                     | What it checks                                                                                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| [clean.test.ts](tests/clean.test.ts)     | Invalid rows, duplicate handling, reassignment, null latency, negative cost and coverage in both repair modes.                                  |
| [metrics.test.ts](tests/metrics.test.ts) | Traffic-weighted error rates, zero traffic and repaired observations.                                                                           |
| [detect.test.ts](tests/detect.test.ts)   | Noise, short spikes, sustained changes, missing latency, trends and acceptance values on the real file.                                         |
| [api.test.ts](tests/api.test.ts)         | HTTP validation, filtered headlines, series gaps and repair-specific coverage using a temporary server.                                         |
| [e2e.smoke.mjs](tests/e2e.smoke.mjs)     | Visible alert evidence, keyboard drill-down, chart hover, shared URLs, mobile width and recovery after stopping and restarting the test server. |

The browser check runs against the built application. [Passing acceptance run](https://github.com/Hemasai2327/morning-service-review/actions/runs/46885862763).

## How I used Codex

I used Codex to take the project from a small weekly dashboard through cleaning, detection, API, UI and acceptance checks. I pushed back on the week-over-week comparison and supplied a pre-window baseline and explicit onset rule. Codex rewrote the cleaner after the service profiles showed that the conflicting payments observation fit gateway. During acceptance testing, we found that several correct API figures were missing from the page. Codex added the evidence to service detail and a browser assertion for the rendered values.

## What I’d change

With more history, I’d test weekday-specific baselines against the current pooled baseline. Recurring weekday traffic patterns could otherwise look like incidents. I’d compare alert frequency and detection delay on held-out weeks before adopting the change.
