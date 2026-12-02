import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:4173");
  await page.getByRole("button", { name: "Inspect service" }).click();
  await page.waitForFunction(
    () => document.querySelector("select")?.value === "search",
  );
  assert.equal(await page.locator("tbody tr").count(), 1);
  await page.getByLabel("Service", { exact: true }).selectOption("");
  await page.waitForFunction(
    () => document.querySelectorAll("tbody tr").length === 8,
  );
  console.log("Service drill-down and fleet reset passed.");
} finally {
  await browser.close();
}
