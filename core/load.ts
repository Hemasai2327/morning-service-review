import type { Usage } from "./types";
export function parseRow(input: unknown): Usage | string {
  if (!input || typeof input !== "object") return "Expected an object.";
  const fields = input as Record<string, unknown>;
  const { date, service, region, requests, errors, p95_ms, cost_usd } = fields;
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return "Invalid calendar date: " + String(date);
  if (
    typeof service !== "string" ||
    !service.trim() ||
    typeof region !== "string" ||
    !region.trim()
  )
    return "Missing service or region.";
  if (
    typeof requests !== "number" ||
    !Number.isSafeInteger(requests) ||
    requests < 0 ||
    typeof errors !== "number" ||
    !Number.isSafeInteger(errors) ||
    errors < 0 ||
    errors > requests
  )
    return (
      "Invalid counts: requests=" +
      String(requests) +
      ", errors=" +
      String(errors)
    );
  if (
    p95_ms !== null &&
    (typeof p95_ms !== "number" || !Number.isFinite(p95_ms) || p95_ms < 0)
  )
    return "Invalid p95_ms: " + String(p95_ms);
  if (typeof cost_usd !== "number" || !Number.isFinite(cost_usd))
    return "Invalid cost_usd: " + String(cost_usd);
  return { date, service, region, requests, errors, p95_ms, cost_usd };
}
