import type { Usage } from "./types";
export function normalize(rows: Usage[]) {
  const groups = new Map<string, Map<string, Usage>>();
  for (const raw of rows) {
    const row = { ...raw, service: raw.service.trim().toLowerCase() };
    const key = JSON.stringify([row.date, row.service, row.region]);
    const variants = groups.get(key) ?? new Map();
    variants.set(
      JSON.stringify([row.requests, row.errors, row.p95_ms, row.cost_usd]),
      row,
    );
    groups.set(key, variants);
  }
  return [...groups.values()]
    .filter((group) => group.size === 1)
    .map((group) => [...group.values()][0]);
}
