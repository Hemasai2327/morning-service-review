import test from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../core/clean";
import { summarize } from "../core/metrics";
import { review } from "../core/brief";
import { readFileSync } from "node:fs";
const rows = normalize(
  JSON.parse(
    readFileSync(
      new URL("../data/service-usage.json", import.meta.url),
      "utf8",
    ),
  ),
);
test("remove duplicate and ambiguous service-days", () => {
  assert.equal(rows.length, 238);
  assert.equal(
    rows.filter((r) => r.date === "2026-10-12" && r.service === "payments-api")
      .length,
    1,
  );
  assert.equal(
    rows.filter((r) => r.date === "2026-10-19" && r.service === "payments-api")
      .length,
    0,
  );
});
test("weight errors by traffic and retain missing daily coverage", () => {
  assert.equal(
    summarize([
      { requests: 10, errors: 5 },
      { requests: 990, errors: 5 },
    ]).rate,
    1,
  );
  assert.equal(
    review(rows, "payments-api").daily.find((r) => r.date === "2026-10-19")
      ?.rate,
    null,
  );
});
