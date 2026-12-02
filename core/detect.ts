import type { Usage } from "./types";
import { limits } from "./baseline";
import { pooledRate, excessFailures, shiftDay } from "./metrics";
function onset(
  rows: Usage[],
  threshold: number | null,
  valueOf: (row: Usage) => number | null,
) {
  if (threshold === null) return null;
  let count = 0;
  let start: string | null = null;
  let previous: string | null = null;
  for (const row of rows) {
    if (previous && shiftDay(previous, 1) !== row.date) count = 0;
    previous = row.date;
    const value = valueOf(row);
    if (value === null) continue;
    if (value <= threshold) {
      count = 0;
      continue;
    }
    if (!count) start = row.date;
    if (++count === 3) return start;
  }
  return null;
}
const rateOf = (row: Usage) =>
  row.requests ? row.errors / row.requests : null;
function trendOf(rows: Usage[], weekStart: string) {
  const points = rows
    .filter((row) => row.requests > 0)
    .map((row) => ({
      day: (Date.parse(row.date) - Date.parse(weekStart)) / 86400000,
      rate: rateOf(row)!,
    }));
  if (points.length < 2) return "steady";
  const meanDay =
    points.reduce((sum, point) => sum + point.day, 0) / points.length;
  const meanRate =
    points.reduce((sum, point) => sum + point.rate, 0) / points.length;
  // The regression denominator is positive; only the sign is needed.
  const covariance = points.reduce(
    (sum, point) => sum + (point.day - meanDay) * (point.rate - meanRate),
    0,
  );
  const mean = (subset: typeof points) =>
    subset.reduce((sum, point) => sum + point.rate, 0) / subset.length;
  if (
    covariance > 0 &&
    mean(points.filter((point) => point.day >= 4)) >
      mean(points.filter((point) => point.day < 4))
  )
    return "worsening";
  return covariance < 0 ? "improving" : "steady";
}
function ratio(value: number | null, baseline: number | null) {
  return value === null || baseline === null || baseline === 0
    ? null
    : value / baseline;
}
export function detect(serviceRows: Usage[], windowFrom: string, to: string) {
  const rows = [...serviceRows].sort((left, right) =>
    left.date.localeCompare(right.date),
  );
  const baselineRows = rows.filter((row) => row.date < windowFrom);
  const windowRows = rows.filter(
    (row) => row.date >= windowFrom && row.date <= to,
  );
  const weekStart = shiftDay(to, -6);
  const weekRows = windowRows.filter((row) => row.date >= weekStart);
  const baselineRate = pooledRate(baselineRows);
  const rateLimits = limits(baselineRows.map(rateOf));
  const latencyLimits = limits(baselineRows.map((row) => row.p95_ms));
  const sufficient = baselineRows.length >= 7;
  const rateOnset = sufficient
    ? onset(windowRows, rateLimits.threshold, rateOf)
    : null;
  const latencyOnset = sufficient
    ? onset(windowRows, latencyLimits.threshold, (row) => row.p95_ms)
    : null;
  const firstOnset =
    [rateOnset, latencyOnset].filter((date) => date !== null).sort()[0] ?? null;
  const metrics: ("errorRate" | "p95")[] = [];
  if (rateOnset) metrics.push("errorRate");
  if (latencyOnset) metrics.push("p95");
  const currentRate = pooledRate(weekRows);
  const latestP95 =
    windowRows
      .map((row) => row.p95_ms)
      .filter((value) => value !== null)
      .at(-1) ?? null;
  const errorRatio = ratio(currentRate, baselineRate);
  const latencyRatio = ratio(latestP95, latencyLimits.median);
  const status = !sufficient
    ? "insufficient-data"
    : !firstOnset
      ? "ok"
      : (errorRatio ?? 0) >= 2 || (latencyRatio ?? 0) >= 2
        ? "critical"
        : "watch";
  return {
    status,
    onset: firstOnset,
    rateOnset,
    latencyOnset,
    metrics,
    baselineRate,
    currentRate,
    requests7d: weekRows.reduce((sum, row) => sum + row.requests, 0),
    errorRatio,
    baselineP95: latencyLimits.median,
    latestP95,
    latencyRatio,
    excessFailuresSinceOnset: firstOnset
      ? excessFailures(
          windowRows.filter((row) => row.date >= firstOnset),
          baselineRate,
        )
      : 0,
    excessFailures7d: excessFailures(weekRows, baselineRate),
    trend: trendOf(weekRows, weekStart),
    rateLimits,
    latencyLimits,
  };
}
