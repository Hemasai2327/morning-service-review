# Morning Service Review

From a fresh checkout run `npm start` with Node 22+ and open http://127.0.0.1:4173. Run `npm test` for the data checks. Subsequent runs use `npm start`. The build type-checks the server and client, bundles React, and compiles Tailwind CSS.

The opening view compares October 24–30 with October 17–23. Search merits review first. Its error rate rose from 0.84% to 2.70% across 1,564,182 requests. Select a service to see its own totals and 30-day trend.

## Implementation

The React and TypeScript client uses shadcn/ui table and native select components. The TypeScript Node HTTP server serves the page and `GET /api/review`, with an optional `service` query parameter. core/clean.ts normalizes the bundled dataset. core/brief.ts calculates the response. Rates use total errors divided by total requests. The table ranks increases in percentage points and requires coverage on all fourteen comparison dates.

## Source and data handling

The [take-home dataset](https://hiring.safeai.global/datasets/service-usage.json) contains 241 records. Service names are trimmed and lowercased. Rows are grouped by service, date and region. One identical October 12 payments duplicate counts once. Two conflicting October 19 payments observations are excluded because their attribution is ambiguous. Web gateway is also missing that day. This leaves 238 observations. The trend leaves incomplete days blank. Two missing latency values and a negative cost remain in the raw file and do not affect these metrics.

With more time I would rank changes by estimated excess failures as well as percentage-point change, so the lead could prioritize customer impact across services of different sizes.
