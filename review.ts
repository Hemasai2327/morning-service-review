export interface Usage {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number;
}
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

export function summarize(rows: Pick<Usage, "requests" | "errors">[]) {
  const requests = rows.reduce((sum, r) => sum + r.requests, 0);
  const errors = rows.reduce((sum, r) => sum + r.errors, 0);
  return {
    requests,
    errors,
    rate: requests ? (errors / requests) * 100 : null,
  };
}

export function review(rows: Usage[], filter?: string | null) {
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const names = [...new Set(rows.map((r) => r.service))].sort();
  const selected = rows.filter((r) => !filter || r.service === filter);
  const week = dates.slice(-7),
    prior = dates.slice(-14, -7);
  const services = names
    .filter((name) => !filter || name === filter)
    .map((name) => {
      const own = selected.filter((r) => r.service === name);
      const current = own.filter((r) => week.includes(r.date));
      const previous = own.filter((r) => prior.includes(r.date));
      const now = summarize(current),
        before = summarize(previous);
      const complete = [...week, ...prior].every((date) =>
        own.some((r) => r.date === date),
      );
      return {
        name,
        ...now,
        before: before.rate,
        change:
          complete && before.rate !== null && now.rate !== null
            ? now.rate - before.rate
            : null,
      };
    })
    .sort((a, b) => (b.change ?? -Infinity) - (a.change ?? -Infinity));
  const daily = dates.map((date) => {
    const day = selected.filter((r) => r.date === date);
    const reporting = new Set(day.map((row) => row.service)).size;
    const totals = summarize(day);
    return {
      date,
      ...totals,
      reporting,
      expected: services.length,
      rate: reporting === services.length ? totals.rate : null,
    };
  });
  return {
    names,
    week,
    prior,
    services,
    daily,
    ...summarize(selected.filter((r) => week.includes(r.date))),
  };
}
