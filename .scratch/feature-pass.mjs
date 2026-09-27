import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const { baseUrl, stop } = await startWalkServer();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const fails = [];

function check(name, ok, detail) {
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) {
    fails.push(name);
  }
}

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "New Project" }).click();
  await page.locator("#job-folder").fill(`FeaturePass${Date.now()}`);
  await page.locator("#project-name").fill("Feature Pass");
  await page.locator("#create").click();
  await page.locator(".btn-primary[data-add-sheet]").click();
  await page.locator("[data-viewport]").waitFor({ timeout: 15000 });

  await page.getByRole("button", { name: "Line", exact: true }).click();
  const box = await page.locator("[data-viewport]").boundingBox();
  if (!box) {
    throw new Error("no viewport");
  }
  const x = box.x + 180;
  const y = box.y + 160;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 160, y + 40, { steps: 8 });
  const during = await page.locator("[data-command-readout]").innerText();
  check("line readout while dragging", /in/.test(during), during);
  await page.mouse.up();
  await page.waitForTimeout(300);
  const shapes = await page.locator("[data-shape-id]").count();
  check("line landed on the sheet", shapes >= 1, String(shapes));

  const before = await page.locator("[data-desk]").evaluate((node) => getComputedStyle(node).getPropertyValue("--desk-zoom"));
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.waitForTimeout(200);
  const after = await page.locator("[data-desk]").evaluate((node) => getComputedStyle(node).getPropertyValue("--desk-zoom"));
  check("zoom in changes the sheet", before !== after, `${before} -> ${after}`);

  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.locator("[data-block-id='block-chair']").click();
  await page.locator("[data-block-id='block-chair'][aria-pressed='true']").waitFor();
  await page.mouse.click(box.x + 240, box.y + 220);
  await page.waitForTimeout(400);
  const devices = await page.locator("[data-device-id]").count();
  check("chair drops on the sheet", devices >= 1, String(devices));

  await page.getByRole("tab", { name: "Schedules" }).click();
  await page.getByRole("button", { name: /Door Schedule/ }).click();
  await page.getByRole("button", { name: "Put on sheet" }).click();
  await page.getByRole("button", { name: "Back to Sheets" }).click();
  await page.locator("[data-sheet-table]").waitFor({ timeout: 5000 });
  const heading = await page.locator("[data-sheet-table]").innerText();
  check("schedule sits on the sheet", heading.includes("Door Schedule"), heading.slice(0, 80));
  const patching = await page.getByRole("button", { name: /Patching Schedule/ }).innerText();
  check("a chair stays off the patching count", /0 rows/.test(patching), patching);

  await page.locator("[data-viewport]").dblclick({ position: { x: 40, y: 40 } });
  await page.getByText("Viewport · Esc leaves").waitFor({ timeout: 5000 });
  const sheetZoom = await page.locator("[data-desk]").evaluate((node) => getComputedStyle(node).getPropertyValue("--desk-zoom"));
  const worldBefore = await page.locator("[data-viewport-world]").getAttribute("style");
  await page.mouse.move(box.x + 200, box.y + 180);
  await page.mouse.wheel(0, -200);
  await page.waitForTimeout(200);
  const sheetZoomAfter = await page.locator("[data-desk]").evaluate((node) => getComputedStyle(node).getPropertyValue("--desk-zoom"));
  const worldAfter = await page.locator("[data-viewport-world]").getAttribute("style");
  check("viewport zoom leaves the sheet still", sheetZoom === sheetZoomAfter, `${sheetZoom} -> ${sheetZoomAfter}`);
  check("viewport zoom moves the plan", worldBefore !== worldAfter, `${worldBefore} -> ${worldAfter}`);

  await page.screenshot({ path: ".scratch/compare/feature-pass.png" });
} catch (error) {
  console.log("FAIL run", error instanceof Error ? error.message : error);
  fails.push("run");
  await page.screenshot({ path: ".scratch/compare/feature-pass-fail.png" }).catch(() => {});
} finally {
  await browser.close();
  await stop();
}

if (fails.length) {
  process.exit(1);
}
