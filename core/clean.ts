import type { Usage, Fix, FixKind } from "./types";
import { parseRow } from "./load";
function median(values: number[]) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}
function features(row: Usage) {
  return [
    row.requests > 0 ? Math.log10(row.requests) : null,
    row.p95_ms,
    row.requests > 0 && row.cost_usd !== null && row.cost_usd >= 0
      ? row.cost_usd / row.requests
      : null,
  ];
}
function profile(rows: Usage[]) {
  const vectors = rows.map(features);
  return [0, 1, 2].map((index) => {
    const values = vectors
      .map((vector) => vector[index])
      .filter((value) => value !== null);
    const center = median(values);
    return {
      center,
      scale: 1.4826 * median(values.map((value) => Math.abs(value - center))),
    };
  });
}
function distance(
  row: Usage,
  reference: ReturnType<typeof profile> | undefined,
) {
  if (!reference) return Infinity;
  let score = 0;
  for (const [index, value] of features(row).entries()) {
    const { center, scale } = reference[index];
    if (value === null || !Number.isFinite(center)) return Infinity;
    const difference = Math.abs(value - center);
    score += scale ? difference / scale : difference === 0 ? 0 : Infinity;
  }
  return score;
}
const key = (date: string, service: string) => JSON.stringify([date, service]);
export function clean(input: readonly unknown[], { repairs = true } = {}) {
  const fixes: Fix[] = [];
  const counts = new Map<string, number>();
  function record(
    kind: FixKind,
    date: string,
    service: string,
    action: string,
    evidence: string,
  ) {
    const base = [kind, date, service].join(":");
    const occurrence = (counts.get(base) ?? 0) + 1;
    counts.set(base, occurrence);
    fixes.push({
      id: occurrence === 1 ? base : base + ":" + occurrence,
      kind,
      date,
      service,
      action,
      evidence,
      reversible: kind === "reassigned-row",
    });
  }
  const groups = new Map<string, Usage[]>();
  for (const [index, item] of input.entries()) {
    const row = parseRow(item);
    if (typeof row === "string") {
      const original = item as Partial<Usage> | null;
      record(
        "rejected-row",
        String(original?.date ?? ""),
        String(original?.service ?? ""),
        "Rejected invalid observation.",
        "Row " + (index + 1) + ": " + row,
      );
      continue;
    }
    const original = row.service;
    row.service = original.trim().toLowerCase();
    if (original !== row.service)
      record(
        "normalized-name",
        row.date,
        row.service,
        "Normalized the service name.",
        JSON.stringify(original) + " → " + row.service,
      );
    const groupKey = key(row.date, row.service);
    const group = groups.get(groupKey) ?? [];
    if (
      group.some((existing) => JSON.stringify(existing) === JSON.stringify(row))
    ) {
      record(
        "exact-duplicate",
        row.date,
        row.service,
        "Kept one identical observation.",
        JSON.stringify(row),
      );
      continue;
    }
    group.push(row);
    groups.set(groupKey, group);
  }
  const samples = new Map<string, Usage[]>();
  for (const group of groups.values()) {
    if (group.length !== 1) continue;
    const row = group[0];
    const history = samples.get(row.service) ?? [];
    history.push(row);
    samples.set(row.service, history);
  }
  const profiles = new Map(
    [...samples].map(([service, history]) => [service, profile(history)]),
  );
  const occupied = new Set(groups.keys());
  const rows: Usage[] = [];
  for (const group of groups.values()) {
    const ownProfile = profiles.get(group[0].service);
    const ranked = [...group].sort(
      (left, right) => distance(left, ownProfile) - distance(right, ownProfile),
    );
    rows.push(ranked[0]);
    for (const row of ranked.slice(1)) {
      const nearest = [...profiles]
        .map(([service, reference]) => ({
          service,
          score: distance(row, reference),
        }))
        .sort((left, right) => left.score - right.score);
      const candidate = nearest[0];
      const ownDistance = distance(row, ownProfile);
      const evidence =
        row.requests.toLocaleString("en-US") +
        " requests, p95 " +
        row.p95_ms +
        " ms, $" +
        row.cost_usd +
        ". Label " +
        row.service +
        " distance " +
        ownDistance.toFixed(2) +
        ". Nearest " +
        (candidate?.service ?? "unknown") +
        " distance " +
        (candidate?.score.toFixed(2) ?? "unavailable") +
        ".";
      if (
        repairs &&
        candidate &&
        Number.isFinite(ownDistance) &&
        candidate.score < ownDistance &&
        candidate.score * 3 <= ownDistance &&
        candidate.score !== nearest[1]?.score &&
        !occupied.has(key(row.date, candidate.service))
      ) {
        rows.push({ ...row, service: candidate.service });
        occupied.add(key(row.date, candidate.service));
        record(
          "reassigned-row",
          row.date,
          candidate.service,
          "Moved observation to " + candidate.service + ".",
          evidence + " Destination had no observation on this date.",
        );
      } else
        record(
          "dropped-conflict",
          row.date,
          row.service,
          "Dropped conflicting observation.",
          evidence + (repairs ? "" : " Repairs disabled."),
        );
    }
  }
  for (const row of rows) {
    if (row.p95_ms === null)
      record(
        "missing-latency",
        row.date,
        row.service,
        "Excluded observation from latency figures.",
        "Null p95; retained " +
          row.requests +
          " requests and " +
          row.errors +
          " errors.",
      );
    if (row.cost_usd !== null && row.cost_usd < 0) {
      record(
        "negative-cost",
        row.date,
        row.service,
        "Excluded possible refund from spend.",
        "Reported cost: $" + row.cost_usd + ".",
      );
      row.cost_usd = null;
    }
  }
  return { rows, fixes };
}
