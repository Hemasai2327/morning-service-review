import type { Usage } from "./types";
import { summarize } from "./metrics";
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
