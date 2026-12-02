import type { Usage } from "./types";
import { summarize } from "./metrics";
import { detect } from "./detect";
import { pooledRate, shiftDay } from "./metrics";
import type { Fix } from "./types";
export function buildBrief(
  dataset: { rows: Usage[]; fixes: Fix[] },
  options: {
    from?: string;
    to?: string;
    service?: string;
    q?: string;
    repairs?: boolean;
  } = {},
) {
  const dates = dataset.rows.map((row) => row.date).sort();
  const from = options.from ?? dates[0];
  const to = options.to ?? dates.at(-1)!;
  const windowFrom = [from, shiftDay(to, -13)].sort()[1];
  const names = [...new Set(dataset.rows.map((row) => row.service))].filter(
    (name) =>
      (!options.service || name === options.service) &&
      name.includes((options.q ?? "").toLowerCase()),
  );
  const reports = names.map((name) => {
    const serviceRows = dataset.rows.filter((row) => row.service === name);
    const selectedRows = serviceRows
      .filter((row) => row.date >= from && row.date <= to)
      .sort((left, right) => left.date.localeCompare(right.date));
    const result = detect(serviceRows, windowFrom, to);
    return {
      name,
      result,
      summary: {
        name,
        region: serviceRows[0].region,
        status: result.status,
        requests: summarize(selectedRows).requests,
        errorRate: pooledRate(selectedRows),
        baselineRate: result.baselineRate,
        p95: result.latestP95,
        baselineP95: result.baselineP95,
        spend: selectedRows.reduce((sum, row) => sum + (row.cost_usd ?? 0), 0),
        daysCovered: selectedRows.length,
        daysExpected: 1 + (Date.parse(to) - Date.parse(from)) / 86400000,
        spark: selectedRows.map((row) => pooledRate([row])),
      },
    };
  });
  const alerts = reports
    .flatMap(({ name, result }) => {
      if (!result.onset) return [];
      const comparison = (value: number | null) =>
        value === null ? "unavailable" : value.toFixed(1) + "× normal";
      const start = new Date(result.onset).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
      const sentence =
        name +
        ": errors " +
        comparison(result.errorRatio) +
        " and p95 " +
        comparison(result.latencyRatio) +
        " since " +
        start +
        "; about " +
        Math.round(result.excessFailures7d).toLocaleString("en-US") +
        " extra failed requests in the last 7 days; " +
        (result.trend === "worsening" ? "still getting worse" : result.trend) +
        ".";
      return [
        {
          service: name,
          status: result.status,
          onset: result.onset,
          metrics: result.metrics,
          baselineRate: result.baselineRate,
          currentRate: result.currentRate,
          requests7d: result.requests7d,
          errorRatio: result.errorRatio,
          baselineP95: result.baselineP95,
          latestP95: result.latestP95,
          latencyRatio: result.latencyRatio,
          excessFailuresSinceOnset: result.excessFailuresSinceOnset,
          excessFailures7d: result.excessFailures7d,
          trend: result.trend,
          sentence,
        },
      ];
    })
    .sort((left, right) => right.excessFailures7d - left.excessFailures7d);
  const worst = reports
    .filter((report) => report.result.latencyRatio !== null)
    .sort(
      (left, right) => right.result.latencyRatio! - left.result.latencyRatio!,
    )[0];
  const order = ["critical", "watch", "ok", "insufficient-data"];
  return {
    range: {
      from,
      to,
      windowFrom,
      baselineFrom: dates[0],
      baselineTo: shiftDay(windowFrom, -1),
    },
    headline: {
      needsAttention: alerts.length,
      totalServices: names.length,
      excessFailures7d: alerts.reduce(
        (sum, alert) => sum + alert.excessFailures7d,
        0,
      ),
      worstLatency: worst
        ? { service: worst.name, ratio: worst.result.latencyRatio }
        : null,
    },
    alerts,
    services: reports
      .map((report) => report.summary)
      .sort(
        (left, right) =>
          order.indexOf(left.status) - order.indexOf(right.status) ||
          left.name.localeCompare(right.name),
      ),
    dataQuality: {
      fixCount: dataset.fixes.length,
      reassigned: dataset.fixes.filter((fix) => fix.kind === "reassigned-row")
        .length,
      repairsOn: options.repairs ?? true,
    },
  };
}
