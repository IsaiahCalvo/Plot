import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const { baseUrl, stop } = await startWalkServer();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const fails = [];
function check(name, ok, detail) {
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) fails.push(name);
}
try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "New Project" }).click();
  await page.locator("#job-folder").fill(`BarPass${Date.now()}`);
  await page.locator("#project-name").fill("Bar Pass");
  await page.locator("#create").click();
  await page.locator(".btn-primary[data-add-sheet]").click();
  await page.locator("[data-viewport]").waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Line", exact: true }).click();
  const bar = page.locator("[data-command-bar]");
  await bar.waitFor({ timeout: 5000 });
  const text = await bar.innerText();
  const done = await page.locator("[data-command-done]").count();
  check("line opens the command bar", text.includes("first") && text.includes("point") && done === 1, text.replace(/\s+/g, " "));
  await page.screenshot({ path: ".scratch/compare/command-bar-pass.png" });
  await page.locator("[data-command-done]").click();
  await page.waitForTimeout(300);
  check("Done leaves the command", (await page.locator("[data-command-bar]").count()) === 0);
} catch (error) {
  console.log("FAIL run", error instanceof Error ? error.message : error);
  fails.push("run");
} finally {
  await browser.close();
  await stop();
}
if (fails.length) process.exit(1);
