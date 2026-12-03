import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { ChartContainer, ChartTooltip } from "./ui/chart";
import { Card } from "./ui/card";
import { useResource, type Brief } from "../hooks/useBrief";
import {
  formatCount,
  formatMoney,
  formatRate,
  formatLatency,
  formatDate,
} from "../lib/format";
import { ErrorState, LoadingSkeleton } from "./States";
type Metric = "errorRate" | "p95" | "requests" | "cost";
interface Series {
  service: string;
  onset: string | null;
  baseline: {
    rateMedian: number | null;
    rateThreshold: number | null;
    p95Threshold: number | null;
  };
  days: ({ date: string } & Record<Metric, number | null>)[];
}
const metrics = {
  errorRate: { label: "Error rate", format: formatRate },
  p95: { label: "p95 latency", format: formatLatency },
  requests: {
    label: "Requests",
    format: (value: number | null) =>
      value === null ? "—" : formatCount(value),
  },
  cost: { label: "Cost", format: formatMoney },
};
function MetricChart({ metric, series }: { metric: Metric; series: Series }) {
  const { label, format } = metrics[metric];
  const threshold =
    metric === "errorRate"
      ? series.baseline.rateThreshold
      : metric === "p95"
        ? series.baseline.p95Threshold
        : null;
  return (
    <Card className="chart">
      <h3>{label}</h3>
      <ChartContainer
        config={{ [metric]: { label, color: "var(--color-chart-5)" } }}
        className="plot"
      >
        <LineChart
          data={series.days}
          margin={{ top: 14, right: 18, bottom: 2, left: 8 }}
        >
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey="date" tickFormatter={formatDate} minTickGap={30} />
          <YAxis tickFormatter={format} width={68} />
          {threshold !== null && (
            <ReferenceArea
              y1={0}
              y2={threshold}
              ifOverflow="extendDomain"
              fill="var(--color-chart-1)"
              fillOpacity={0.5}
            />
          )}
          <ChartTooltip
            filterNull={false}
            labelFormatter={(value) => formatDate(String(value))}
            formatter={(value) => [
              typeof value === "number" ? format(value) : "Unavailable",
              label,
            ]}
          />
          <Line
            type="linear"
            dataKey={metric}
            stroke="var(--color-chart-5)"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
          {series.onset && (
            <ReferenceLine
              x={series.onset}
              stroke="var(--color-destructive)"
              strokeDasharray="4 3"
              label={{
                value: formatDate(series.onset) + " onset",
                position: "insideTopLeft",
              }}
            />
          )}
        </LineChart>
      </ChartContainer>
    </Card>
  );
}
export function IncidentChart({
  service,
  brief,
}: {
  service: string;
  brief: Brief;
}) {
  const query = new URLSearchParams({
    from: brief.range.from,
    to: brief.range.to,
    repairs: brief.dataQuality.repairsOn ? "on" : "off",
  });
  const result = useResource<Series>(
    "/api/services/" + encodeURIComponent(service) + "/series?" + query,
  );
  return (
    <div className="incident-chart">
      {result.error ? (
        <ErrorState error={result.error} retry={result.retry} />
      ) : result.data ? (
        <MetricChart metric="errorRate" series={result.data} />
      ) : (
        <div role="status">Loading daily error rate…</div>
      )}
    </div>
  );
}
export function ServiceDetail({
  service,
  params,
  brief,
}: {
  brief: Brief;
  service: string;
  params: URLSearchParams;
}) {
  const alert = brief.alerts.find((item) => item.service === service);
  const query = new URLSearchParams(params);
  query.delete("service");
  query.delete("q");
  const result = useResource<Series>(
    "/api/services/" + encodeURIComponent(service) + "/series?" + query,
  );
  return (
    <section>
      <h2>{service} detail</h2>
      {result.error ? (
        <ErrorState error={result.error} retry={result.retry} />
      ) : result.data ? (
        <>
          {alert && (
            <Card className="alert-evidence">
              <h3>Evidence behind this alert</h3>
              <p>
                Analysis {formatDate(brief.range.windowFrom)} –{" "}
                {formatDate(brief.range.to)} · Baseline{" "}
                {formatDate(brief.range.baselineFrom)} –{" "}
                {formatDate(brief.range.baselineTo)}
              </p>
              <p>
                Last seven days: {formatRate(alert.currentRate)} errors across{" "}
                {formatCount(alert.requests7d)} requests. Baseline:{" "}
                {formatRate(alert.baselineRate)} pooled,{" "}
                {formatRate(result.data.baseline.rateMedian)} median daily rate.
              </p>
              <p>
                Latest p95 {formatLatency(alert.latestP95)} · Baseline median{" "}
                {formatLatency(alert.baselineP95)}. Estimated extra failures
                since onset: {formatCount(alert.excessFailuresSinceOnset)}.
              </p>
            </Card>
          )}
          <p className="muted">
            Shading shows the baseline threshold. Hover or use the arrow keys to
            inspect daily values.
          </p>
          <div className="charts">
            {(Object.keys(metrics) as Metric[]).map((metric) => (
              <MetricChart key={metric} metric={metric} series={result.data!} />
            ))}
          </div>
        </>
      ) : (
        <LoadingSkeleton />
      )}
    </section>
  );
}
