import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../server/index";
const server = createApp();
let origin: string;
before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  origin = "http://127.0.0.1:" + address.port;
});
after(() => new Promise<void>((resolve) => server.close(() => resolve())));
test("health, catalog and quality describe the cleaned dataset", async () => {
  for (const [path, check] of [
    ["health", "rows"],
    ["data-quality", "cleanRows"],
  ] as const) {
    const response = await fetch(origin + "/api/" + path);
    assert.equal(response.status, 200);
    assert.equal((await response.json())[check], 240);
  }
  assert.equal(
    (await (await fetch(origin + "/api/services")).json()).length,
    8,
  );
});
test("invalid, repeated and unknown parameters have structured errors", async () => {
  for (const [query, field] of [
    ["service=unknown", "service"],
    ["from=2026-13-01", "from"],
    ["from=2026-10-30&to=2026-10-01", "from"],
    ["to=2025-01-01", "to"],
    ["repairs=maybe", "repairs"],
    ["extra=x", "extra"],
    ["q=one&q=two", "q"],
    ["q=" + "x".repeat(51), "q"],
  ]) {
    const response = await fetch(origin + "/api/brief?" + query);
    assert.equal(response.status, 400);
    const error = await response.json();
    assert.equal(error.field, field);
    assert.ok(error.error);
  }
  assert.equal((await fetch(origin + "/api/other")).status, 404);
});
test("brief, filters and repair selection agree with detection", async () => {
  const get = async (query: string) =>
    (await fetch(origin + "/api/brief" + query)).json();
  const brief = await get("");
  assert.equal(brief.alerts.length, 1);
  assert.equal(brief.alerts[0].service, "search");
  assert.equal(brief.alerts[0].onset, "2026-10-22");
  assert.equal(brief.alerts[0].status, "critical");
  assert.equal(
    brief.services.filter((row: { status: string }) => row.status === "ok")
      .length,
    7,
  );
  const filtered = await get("?service=payments-api");
  assert.equal(filtered.headline.totalServices, 1);
  assert.equal(filtered.services[0].daysCovered, 30);
  assert.equal(filtered.services[0].status, "ok");
  const gap = await get("?repairs=off&q=WEB");
  assert.equal(gap.services[0].daysCovered, 29);
  const series = await (
    await fetch(origin + "/api/services/search/series")
  ).json();
  assert.equal(series.days.length, 30);
  assert.equal(series.onset, "2026-10-22");
});

test("series preserves missing observations as gaps and restricts its own parameters", async () => {
  const response = await fetch(
    origin +
      "/api/services/web-gateway/series?from=2026-10-19&to=2026-10-19&repairs=off",
  );
  const series = await response.json();
  assert.equal(series.days.length, 1);
  assert.deepEqual(series.days[0], {
    date: "2026-10-19",
    requests: null,
    errors: null,
    errorRate: null,
    p95: null,
    cost: null,
    badRate: false,
    badP95: false,
  });
  const invalid = await fetch(origin + "/api/services/search/series?q=query");
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).field, "q");
  const method = await fetch(origin + "/api/health", { method: "POST" });
  assert.equal(method.status, 405);
});
