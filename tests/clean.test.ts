import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clean } from "../core/clean";
const raw = JSON.parse(
  readFileSync(new URL("../data/service-usage.json", import.meta.url), "utf8"),
);
test("normalize padded mixed-case names and keep exact duplicates once", () => {
  const sample = { ...raw[0], service: "  Example  " };
  const result = clean([sample, { ...sample, service: "example" }]);
  assert.deepEqual(
    result.rows.map((row) => row.service),
    ["example"],
  );
  assert.deepEqual(
    result.fixes.map((fix) => fix.kind),
    ["normalized-name", "exact-duplicate"],
  );
  assert.equal(sample.service, "  Example  ");
});
test("recover eight complete service histories with six auditable fixes", () => {
  const { rows, fixes } = clean(raw);
  assert.equal(raw.length, 241);
  assert.equal(rows.length, 240);
  const services = new Set(rows.map((row) => row.service));
  assert.equal(services.size, 8);
  for (const service of services)
    assert.equal(
      new Set(
        rows.filter((row) => row.service === service).map((row) => row.date),
      ).size,
      30,
    );
  assert.equal(fixes.length, 6);
  assert.equal(new Set(fixes.map((fix) => fix.id)).size, 6);
  const repair = fixes.find((fix) => fix.reversible);
  assert.equal(repair?.service, "web-gateway");
  assert.match(repair!.evidence, /588,035/);
  assert.equal(
    rows.find(
      (row) => row.service === "payments-api" && row.date === "2026-10-19",
    )?.requests,
    95398,
  );
  assert.equal(
    rows.find(
      (row) => row.service === "web-gateway" && row.date === "2026-10-19",
    )?.requests,
    588035,
  );
});
test("disabling repairs drops only the mismatched row", () => {
  const result = clean(raw, { repairs: false });
  assert.equal(result.rows.length, 239);
  assert.equal(
    result.rows.filter((row) => row.service === "web-gateway").length,
    29,
  );
  assert.equal(
    result.rows.filter((row) => row.service === "payments-api").length,
    30,
  );
  assert.equal(
    result.fixes.filter((fix) => fix.kind === "dropped-conflict").length,
    1,
  );
});
test("missing latency retains traffic and errors; negative cost excluded from spend", () => {
  const result = clean(raw);
  const missing = result.rows.filter((row) => row.p95_ms === null);
  assert.equal(missing.length, 2);
  assert.equal(
    missing.reduce((sum, row) => sum + row.errors, 0),
    1009,
  );
  assert.equal(
    result.rows.find(
      (row) => row.date === "2026-10-09" && row.service === "search",
    )?.cost_usd,
    null,
  );
  assert.equal(
    result.fixes.filter((fix) => fix.kind === "negative-cost").length,
    1,
  );
});
test("reject malformed rows individually with evidence", () => {
  const { region, ...missing } = raw[0];
  const invalid = [
    missing,
    { ...raw[0], date: "2026-02-30" },
    { ...raw[0], errors: raw[0].requests + 1 },
    { ...raw[0], requests: -1 },
    { ...raw[0], errors: 1.5 },
  ];
  const result = clean(invalid);
  assert.equal(result.rows.length, 0);
  assert.equal(
    result.fixes.filter((fix) => fix.kind === "rejected-row" && fix.evidence)
      .length,
    invalid.length,
  );
});
