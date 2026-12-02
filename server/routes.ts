import type { ServerResponse } from "node:http";
import { clean } from "../core/clean";
import { buildBrief } from "../core/brief";
import { detect } from "../core/detect";
import { pooledRate, shiftDay } from "../core/metrics";
import { sendError, sendJson } from "./http-errors";
export function apiRoutes(raw: unknown[]) {
  const repaired = clean(raw);
  const unrepaired = clean(raw, { repairs: false });
  const dates = repaired.rows.map((row) => row.date).sort();
  const first = dates[0];
  const last = dates.at(-1)!;
  const names = [...new Set(repaired.rows.map((row) => row.service))].sort();
  return (url: URL, response: ServerResponse) => {
    const path = url.pathname;
    const seriesMatch = /^\/api\/services\/([^/]+)\/series$/.exec(path);
    const allowed: Record<string, string[]> = {
      "/api/health": [],
      "/api/services": [],
      "/api/brief": ["from", "to", "q", "service", "repairs"],
      "/api/data-quality": ["repairs"],
    };
    const fields = seriesMatch ? ["from", "to", "repairs"] : allowed[path];
    if (!fields)
      return sendError(response, 404, "Unknown API endpoint", "path");
    const params = url.searchParams;
    for (const field of params.keys())
      if (!fields.includes(field) || params.getAll(field).length !== 1)
        return sendError(response, 400, "Unknown or repeated parameter", field);
    for (const field of ["from", "to"]) {
      const value = params.get(field);
      if (value !== null && !dates.includes(value))
        return sendError(
          response,
          400,
          "Date must be inside the dataset",
          field,
        );
    }
    const from = params.get("from") ?? first;
    const to = params.get("to") ?? last;
    if (from > to)
      return sendError(
        response,
        400,
        "Start date must precede or equal end date",
        "from",
      );
    const service = seriesMatch?.[1] ?? params.get("service") ?? undefined;
    if (service !== undefined && !names.includes(service))
      return sendError(response, 400, "Unknown service", "service");
    const q = params.get("q") ?? "";
    if (q.length > 50)
      return sendError(response, 400, "Search exceeds 50 characters", "q");
    const mode = params.get("repairs") ?? "on";
    if (!["on", "off"].includes(mode))
      return sendError(response, 400, "Use on or off", "repairs");
    const repairs = mode === "on";
    const dataset = repairs ? repaired : unrepaired;
    if (path === "/api/health")
      return sendJson(response, 200, {
        ok: true,
        rows: dataset.rows.length,
        from: first,
        to: last,
      });
    if (path === "/api/services")
      return sendJson(
        response,
        200,
        names.map((name) => {
          const rows = dataset.rows.filter((row) => row.service === name);
          return { name, region: rows[0].region, daysCovered: rows.length };
        }),
      );
    if (path === "/api/data-quality")
      return sendJson(response, 200, {
        rawRows: raw.length,
        cleanRows: dataset.rows.length,
        fixes: dataset.fixes,
      });
    if (path === "/api/brief")
      return sendJson(
        response,
        200,
        buildBrief(dataset, { from, to, service, q, repairs }),
      );
    const rows = dataset.rows.filter((row) => row.service === service);
    const windowFrom = [from, shiftDay(to, -13)].sort()[1];
    const result = detect(rows, windowFrom, to);
    const baseline = {
      rateMedian: result.rateLimits.median,
      rateThreshold: result.rateLimits.threshold,
      p95Median: result.latencyLimits.median,
      p95Threshold: result.latencyLimits.threshold,
    };
    const days = [];
    for (let date = from; date <= to; date = shiftDay(date, 1)) {
      const row = rows.find((item) => item.date === date);
      const errorRate = row ? pooledRate([row]) : null;
      const p95 = row?.p95_ms ?? null;
      days.push({
        date,
        requests: row?.requests ?? null,
        errors: row?.errors ?? null,
        errorRate,
        p95,
        cost: row?.cost_usd ?? null,
        badRate:
          date >= windowFrom &&
          errorRate !== null &&
          baseline.rateThreshold !== null &&
          errorRate > baseline.rateThreshold,
        badP95:
          date >= windowFrom &&
          p95 !== null &&
          baseline.p95Threshold !== null &&
          p95 > baseline.p95Threshold,
      });
    }
    sendJson(response, 200, { service, onset: result.onset, baseline, days });
  };
}
