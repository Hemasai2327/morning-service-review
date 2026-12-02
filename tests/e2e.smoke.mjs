import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:4173");
  await page.locator(".incident").waitFor();
  assert.match(await page.locator(".incident").innerText(), /search/);
  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await page.locator(".chart").first().waitFor();
  assert.equal(await page.locator(".chart").count(), 4);
  assert.match(page.url(), /service=search/);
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
  console.log(
    "Alert, drill-down, four charts, date preset, reset, repair coverage and mobile width passed.",
  );
} finally {
  await browser.close();
}
