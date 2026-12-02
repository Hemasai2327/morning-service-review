import test from "node:test";
import assert from "node:assert/strict";
import { detect } from "../core/detect";
import { buildBrief } from "../core/brief";
import { clean } from "../core/clean";
import { readFileSync } from "node:fs";
import type { Usage } from "../core/types";
function fixture() {
  let seed = 31;
  return Array.from({ length: 30 }, (_, index): Usage => {
    seed = (seed * 48271) % 2147483647;
    return {
      date: "2026-10-" + String(index + 1).padStart(2, "0"),
      service: "example",
      region: "local",
      requests: 10000,
      errors: 100 + (seed % 5),
      p95_ms: 100,
      cost_usd: 10,
    };
  });
}
function evaluate(rows: Usage[]) {
  return detect(rows, "2026-10-17", "2026-10-30");
}
test("baseline noise and isolated one- or two-day spikes do not alert", () => {
  for (const length of [0, 1, 2]) {
    const rows = fixture();
    for (const row of rows.slice(20, 20 + length)) row.errors = 500;
    assert.equal(evaluate(rows).status, "ok");
  }
});
test("sustained step starts on the first bad day", () => {
  const rows = fixture();
  for (const row of rows.slice(20)) row.errors = 500;
  assert.equal(evaluate(rows).onset, "2026-10-21");
});
test("null p95 neither counts nor interrupts a run", () => {
  const rows = fixture();
  rows[20].p95_ms = 500;
  rows[21].p95_ms = null;
  rows[22].p95_ms = 500;
  assert.equal(evaluate(rows).onset, null);
  rows[23].p95_ms = 500;
  assert.equal(evaluate(rows).onset, "2026-10-21");
});
test("trend distinguishes rising and flat final weeks", () => {
  const rows = fixture();
  rows.slice(-7).forEach((row) => (row.errors = 400));
  assert.equal(evaluate(rows).trend, "steady");
  rows.slice(-7).forEach((row, index) => (row.errors += index * 10));
  assert.equal(evaluate(rows).trend, "worsening");
});
test("real dataset matches independent acceptance numbers", () => {
  const dataset = clean(
    JSON.parse(
      readFileSync(
        new URL("../data/service-usage.json", import.meta.url),
        "utf8",
      ),
    ),
  );
  const brief = buildBrief(dataset);
  assert.equal(brief.alerts.length, 1);
  const alert = brief.alerts[0];
  assert.deepEqual(
    [alert.service, alert.status, alert.onset, alert.trend],
    ["search", "critical", "2026-10-22", "worsening"],
  );
  assert.deepEqual(alert.metrics, ["errorRate", "p95"]);
  assert.equal(alert.baselineP95, 250.5);
  assert.equal(alert.latestP95, 1389);
  assert.equal(Math.round(alert.excessFailures7d), 32444);
  assert.equal(Math.round(alert.excessFailuresSinceOnset), 35358);
  assert.equal(
    brief.services.filter((service) => service.status === "ok").length,
    7,
  );
  assert.equal(
    buildBrief(dataset, { from: "2026-10-17" }).alerts[0].baselineRate,
    alert.baselineRate,
  );
});
test("insufficient baseline suppresses detection", () => {
  const result = detect(fixture(), "2026-10-07", "2026-10-20");
  assert.equal(result.status, "insufficient-data");
  assert.equal(result.onset, null);
});
