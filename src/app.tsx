import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Activity, ArrowUpRight } from "lucide-react";
import { NativeSelect } from "./components/ui/native-select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./components/ui/table";
import type { review } from "../review";
type Review = ReturnType<typeof review>;
const count = (n: number) => n.toLocaleString("en-US");
const rate = (n: number | null) => (n === null ? "—" : n.toFixed(2) + "%");
const date = (s: string) =>
  new Date(s + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
function Report({
  data,
  service,
  choose,
}: {
  data: Review;
  service: string;
  choose: (s: string) => void;
}) {
  const first = data.services[0],
    peak = Math.max(0, ...data.daily.map((day) => day.rate ?? 0));
  const [active, setActive] = useState(data.daily.length - 1);
  const point = data.daily[active];
  return (
    <>
      <div className="tools">
        <p>
          {date(data.week[0])} – {date(data.week.at(-1)!)} ·{" "}
          {data.week[0].slice(0, 4)}
        </p>
        <NativeSelect
          aria-label="Service"
          value={service}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All services</option>
          {data.names.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </NativeSelect>
      </div>
      <aside>
        <strong>
          {first.change === null
            ? "Comparison unavailable"
            : first.change > 0
              ? "Review " + first.name
              : "No weekly increase"}
        </strong>
        <p>
          {first.change === null
            ? "The comparison period has incomplete coverage."
            : "Weekly error rate moved from " +
              rate(first.before) +
              " to " +
              rate(first.rate) +
              " across " +
              count(first.requests) +
              " requests."}
        </p>
        {!service && first.change !== null && first.change > 0 && (
          <button onClick={() => choose(first.name)}>
            Inspect service <ArrowUpRight size={15} />
          </button>
        )}
      </aside>
      <div className="metrics">
        {[
          ["Requests", count(data.requests)],
          ["Failed requests", count(data.errors)],
          ["Error rate", rate(data.rate)],
        ].map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <section>
        <h2>Service comparison</h2>
        <p className="note">
          Ranked by weekly change in error rate · percentage points
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              {["Service", "Requests", "Error rate", "Weekly change"].map(
                (t) => (
                  <TableHead key={t}>{t}</TableHead>
                ),
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.services.map((s) => (
              <TableRow key={s.name}>
                <TableCell>
                  <button onClick={() => choose(s.name)}>{s.name}</button>
                </TableCell>
                <TableCell>{count(s.requests)}</TableCell>
                <TableCell>{rate(s.rate)}</TableCell>
                <TableCell>
                  {s.change === null
                    ? "Incomplete"
                    : (s.change > 0 ? "+" : "") + s.change.toFixed(2) + " pp"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
      <section>
        <h2>Daily error rate</h2>
        <p className="note">
          Scale 0–{rate(peak)} · hover, tap, or focus a day for details
        </p>
        <p className="chart-detail" aria-live="polite">
          <strong>{date(point.date)}</strong> ·{" "}
          {point.rate === null
            ? "Incomplete coverage"
            : rate(point.rate) + " error rate"}{" "}
          · {count(point.errors)} observed failures / {count(point.requests)}{" "}
          observed requests · {point.reporting}/{point.expected} services
          reporting
        </p>
        <div className="bars" aria-label="Daily observations">
          {data.daily.map((d, i) => (
            <button
              key={d.date}
              aria-label={
                date(d.date) +
                ", " +
                (d.rate === null
                  ? "incomplete coverage"
                  : rate(d.rate) + " error rate")
              }
              aria-pressed={active === i}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <span
                style={{
                  height: (peak ? (100 * (d.rate ?? 0)) / peak : 0) + "%",
                }}
              />
            </button>
          ))}
        </div>
        <div className="axis">
          <small>{date(data.daily[0].date)}</small>
          <small>{date(data.daily.at(-1)!.date)}</small>
        </div>
      </section>
      <details>
        <summary>Data coverage and calculation notes</summary>
        <p>
          Error rate uses total errors divided by total requests. One October 12
          duplicate counts once. Two conflicting October 19 payments
          observations were excluded. Web gateway also lacks an observation that
          day.
        </p>
      </details>
    </>
  );
}
function App() {
  const [service, choose] = useState(""),
    [data, setData] = useState<Review | null>(null),
    [error, setError] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setData(null);
    fetch("/api/review?service=" + encodeURIComponent(service), {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (!controller.signal.aborted) setData(d);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [service, attempt]);
  return (
    <>
      <header>
        <Activity size={20} /> Service operations
      </header>
      <main>
        <h1>Morning service review</h1>
        {error ? (
          <p role="alert">
            Couldn’t load usage.{" "}
            <button onClick={() => retry(attempt + 1)}>Retry</button>
          </p>
        ) : data ? (
          <Report data={data} service={service} choose={choose} />
        ) : (
          <p role="status">Loading usage…</p>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
