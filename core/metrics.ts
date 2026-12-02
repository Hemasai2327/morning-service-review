import type { Usage } from "./types";
export function summarize(rows: Pick<Usage, "requests" | "errors">[]) {
  const requests = rows.reduce((sum, r) => sum + r.requests, 0);
  const errors = rows.reduce((sum, r) => sum + r.errors, 0);
  return {
    requests,
    errors,
    rate: requests ? (errors / requests) * 100 : null,
  };
}
export function shiftDay(date: string, offset: number) {
  const day = new Date(date + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
}
export function pooledRate(rows: Pick<Usage, "requests" | "errors">[]) {
  const { errors, requests } = summarize(rows);
  return requests ? errors / requests : null;
}
export function excessFailures(rows: Usage[], baselineRate: number | null) {
  return baselineRate === null
    ? 0
    : rows.reduce(
        (total, row) =>
          total + Math.max(0, row.errors - baselineRate * row.requests),
        0,
      );
}
