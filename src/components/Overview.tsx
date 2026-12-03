import { IncidentChart } from "./Detail";
import { useState } from "react";
import type { Brief } from "../hooks/useBrief";
import {
  formatCount,
  formatRate,
  formatRatio,
  formatMoney,
  formatLatency,
  formatDate,
} from "../lib/format";
import { Badge, Button, Tooltip } from "./ui/controls";
import { Card } from "./ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./ui/table";
type Service = Brief["services"][number];
function Spark({ values }: { values: (number | null)[] }) {
  const peak = Math.max(...values.map((value) => value ?? 0), 0.000001);
  return (
    <svg
      width="75"
      height="22"
      viewBox="0 0 75 22"
      aria-label="Daily error rate"
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        points={values
          .map((value, index) =>
            [
              (index * 74) / Math.max(values.length - 1, 1),
              21 - ((value ?? 0) / peak) * 19,
            ].join(","),
          )
          .join(" ")}
      />
    </svg>
  );
}
export function HeadlineStats({ headline }: { headline: Brief["headline"] }) {
  const worst = headline.worstLatency;
  return (
    <div className="stats">
      {[
        [
          "Services needing attention",
          headline.needsAttention + " of " + headline.totalServices,
        ],
        [
          "Estimated extra failures · last 7 days",
          "~" + formatCount(headline.excessFailures7d, true),
        ],
        [
          worst
            ? worst.service + " p95 latency vs. baseline"
            : "Worst latency vs. baseline",
          formatRatio(worst?.ratio ?? null),
        ],
      ].map(([label, value]) => (
        <Card key={label}>
          <strong>{value}</strong>
          <small>{label}</small>
        </Card>
      ))}
    </div>
  );
}
export function AttentionList({
  selected,
  brief,
  inspect,
}: {
  selected: boolean;
  brief: Brief;
  inspect: (name: string) => void;
}) {
  const insufficient = brief.services.some(
    (row) => row.status === "insufficient-data",
  );
  return (
    <section>
      <h2>Needs attention</h2>
      {brief.alerts.map((alert) => (
        <div key={alert.service} className={selected ? "" : "incident-pair"}>
          <Card className="incident">
            <div>
              <Badge>{alert.status}</Badge> <b>{alert.service}</b>
            </div>
            <p>{alert.sentence}</p>
            <div className="inline">
              <small>Onset {formatDate(alert.onset!)}</small>
              <Button onClick={() => inspect(alert.service)}>Inspect</Button>
            </div>
          </Card>
          {!selected && <IncidentChart service={alert.service} brief={brief} />}
        </div>
      ))}
      {!brief.alerts.length && (
        <Card>
          {insufficient
            ? "Insufficient baseline for some services."
            : "All " + brief.services.length + " services within normal range."}
        </Card>
      )}
    </section>
  );
}
export function AllClearList({
  services,
  inspect,
}: {
  services: Service[];
  inspect: (name: string) => void;
}) {
  return (
    <section>
      <h2>Within normal range</h2>
      <div className="chips">
        {services
          .filter((service) => service.status === "ok")
          .map((service) => (
            <Button key={service.name} onClick={() => inspect(service.name)}>
              <Badge>{service.name}</Badge>
            </Button>
          ))}
      </div>
    </section>
  );
}
const columns = [
  ["name", "Service"],
  ["status", "Status"],
  ["requests", "Requests"],
  ["errorRate", "Error rate"],
  ["p95", "p95"],
  ["spend", "Spend"],
  ["daysCovered", "Coverage"],
  ["spark", "Trend"],
] as const;
type SortKey = (typeof columns)[number][0];
export function ServiceTable({
  services,
  inspect,
}: {
  services: Service[];
  inspect: (name: string) => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; direction: number } | null>(
    null,
  );
  function value(row: Service, key: SortKey) {
    if (key === "spark") return (row.spark.at(-1) ?? 0) - (row.spark[0] ?? 0);
    return row[key] ?? -Infinity;
  }
  const sorted = sort
    ? [...services].sort((left, right) => {
        const first = value(left, sort.key);
        const second = value(right, sort.key);
        return (
          sort.direction *
          (typeof first === "number" && typeof second === "number"
            ? first - second
            : String(first).localeCompare(String(second)))
        );
      })
    : services;
  return (
    <section id="services">
      <h2>Service comparison</h2>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map(([key, label]) => (
              <TableHead
                key={key}
                aria-sort={
                  sort?.key === key
                    ? sort.direction === 1
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                <Button
                  onClick={() =>
                    setSort({
                      key,
                      direction: sort?.key === key ? -sort.direction : 1,
                    })
                  }
                >
                  {label}
                </Button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((row) => (
            <TableRow key={row.name} onClick={() => inspect(row.name)}>
              <TableCell>
                <Button
                  onClick={(event) => {
                    event.stopPropagation();
                    inspect(row.name);
                  }}
                >
                  {row.name}
                </Button>
              </TableCell>
              <TableCell>
                <Badge>{row.status}</Badge>
              </TableCell>
              <TableCell>{formatCount(row.requests)}</TableCell>
              <TableCell>
                {formatRate(row.errorRate)}
                <small>base {formatRate(row.baselineRate)}</small>
              </TableCell>
              <TableCell>
                {formatLatency(row.p95)}
                <small>base {formatLatency(row.baselineP95)}</small>
              </TableCell>
              <TableCell>{formatMoney(row.spend)}</TableCell>
              <TableCell>
                {row.daysCovered}/{row.daysExpected}
              </TableCell>
              <TableCell>
                <Tooltip label="Daily error rate over selected range">
                  <Spark values={row.spark} />
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
