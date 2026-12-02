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
