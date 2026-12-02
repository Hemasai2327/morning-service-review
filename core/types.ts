export interface Usage {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
}
export type FixKind =
  | "normalized-name"
  | "exact-duplicate"
  | "reassigned-row"
  | "dropped-conflict"
  | "missing-latency"
  | "negative-cost"
  | "rejected-row";
export interface Fix {
  id: string;
  kind: FixKind;
  date: string;
  service: string;
  action: string;
  evidence: string;
  reversible: boolean;
}
