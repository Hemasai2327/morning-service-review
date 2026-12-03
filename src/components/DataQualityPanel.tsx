import type { Fix } from "../../core/types";
import { useResource } from "../hooks/useBrief";
import { Card } from "./ui/card";
import { Switch } from "./ui/controls";
import { ErrorState } from "./States";
export function DataQualityPanel({
  enabled,
  change,
  count,
}: {
  enabled: boolean;
  change: () => void;
  count?: number;
}) {
  const result = useResource<{
    rawRows: number;
    cleanRows: number;
    fixes: Fix[];
  }>("/api/data-quality?repairs=" + (enabled ? "on" : "off"));
  return (
    <details id="quality">
      <summary>
        Data quality {count !== undefined && "· " + count + " fixes"}
      </summary>
      <Card>
        <label>
          <Switch checked={enabled} onChange={change} /> Apply evidence-based
          repairs
        </label>
        {result.error ? (
          <ErrorState error={result.error} retry={result.retry} />
        ) : result.data ? (
          <>
            <p>
              {result.data.rawRows} source records → {result.data.cleanRows}{" "}
              usable records
            </p>
            <ul>
              {result.data.fixes.map((fix) => (
                <li key={fix.id}>
                  <strong>{fix.service}</strong> · {fix.date} · {fix.kind}
                  <p>
                    {fix.action} {fix.evidence}
                  </p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>Loading data notes…</p>
        )}
      </Card>
    </details>
  );
}
