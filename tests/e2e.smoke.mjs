import { chromium } from "playwright";
import assert from "node:assert/strict";
import { once } from "node:events";
import "tsx/esm";
const { createApp } = await import("../server/index.ts");
const server = createApp();
async function listen(port) {
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}
async function stop() {
  const closed = once(server, "close");
  server.close();
  server.closeAllConnections();
  await closed;
}
const browser = await chromium.launch();
try {
  const port = await listen(0);
  const origin = "http://127.0.0.1:" + port;
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/brief?*",
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto(origin);
  await page.getByRole("status", { name: "Loading review" }).waitFor();
  release();
  await page.locator(".incident").waitFor();
  assert.match(await page.locator(".incident").innerText(), /search/);
  const summary = page.locator(".incident");
  const preview = page.locator(".incident-chart .plot");
  await preview.getByRole("application").waitFor();
  assert.ok((await preview.boundingBox()).x > (await summary.boundingBox()).x);
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(
    (await preview.boundingBox()).y >=
      (await summary.boundingBox()).y + (await summary.boundingBox()).height,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.keyboard.press("Tab");
  for (
    let step = 0;
    step < 30 &&
    !(await page
      .getByRole("button", { name: "Inspect", exact: true })
      .evaluate((button) => button === document.activeElement));
    step++
  )
    await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Inspect");
  assert.ok(
    await page
      .locator(":focus")
      .evaluate(
        (button) => parseFloat(getComputedStyle(button).outlineWidth) > 0,
      ),
  );
  await page.keyboard.press("Enter");
  await page.locator(".chart").first().waitFor();
  assert.equal(await page.locator(".chart").count(), 4);
  assert.match(page.url(), /service=search/);
  const evidence = page.locator(".alert-evidence");
  await evidence.waitFor();
  for (const value of [
    "Oct 17 – Oct 30",
    "Oct 1 – Oct 16",
    "0.62%",
    "0.63%",
    "2.70%",
    "1,564,182",
    "35,358",
    "250.5 ms",
    "1389 ms",
  ])
    assert.ok((await evidence.innerText()).includes(value), value);
  const chart = page.locator(".chart").first();
  await chart.getByRole("application").hover();
  const tooltip = chart.locator(".recharts-tooltip-wrapper");
  await tooltip.waitFor({ state: "visible" });
  assert.match(await tooltip.innerText(), /Error rate/);
  const copied = await browser.newPage();
  await copied.goto(page.url());
  await copied.locator(".chart").first().waitFor();
  assert.equal(await copied.locator(".chart").count(), 4);
  await copied.close();
  await page.goBack();
  await page.waitForFunction(
    () => document.querySelectorAll("tbody tr").length === 8,
  );
  await page.goForward();
  await page.locator(".chart").first().waitFor();
  await page.getByRole("button", { name: "7d", exact: true }).click();
  await page.waitForURL(/from=2026-10-24/);
  await page.getByText("Oct 24 – Oct 30", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.locator("summary").click();
  await page.getByRole("switch").uncheck();
  await page
    .getByRole("row")
    .filter({ hasText: "web-gateway" })
    .getByText("29/30")
    .waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByLabel("Find service").fill("absent-service");
  await page
    .getByText("No services match.", { exact: false })
    .first()
    .waitFor();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.locator(".incident").waitFor();
  await stop();
  await page.getByRole("button", { name: "7d", exact: true }).click();
  await page
    .getByRole("alert")
    .getByRole("button", { name: "Retry" })
    .waitFor();
  await listen(port);
  await page.getByRole("alert").getByRole("button", { name: "Retry" }).click();
  await page.locator(".stats strong").first().waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Loading, empty state, keyboard drill-down, shared URL, history and server restart/retry passed.",
  );
  console.log(
    "Alert, drill-down, four charts, date preset, reset, repair coverage and mobile width passed.",
  );
} finally {
  if (server.listening) await stop();
  await browser.close();
}
