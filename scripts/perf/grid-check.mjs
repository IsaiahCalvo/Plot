// The Camera Schedule's grid after it was made ahead in idle time and put aside
// (readiness item 4): edit, switch to Doors and back, edit again, undo, close
// and reopen. Each line prints what the cell shows; page errors at the end.
//   node scripts/perf/grid-check.mjs http://localhost:8811/
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:8811/";
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(2000);
await page.click('[data-left-panel="schedules"]'); await page.waitForTimeout(1500);
const cell = (x, y) => `.sc-grid tbody td[data-x="${x}"][data-y="${y}"]`;
const text = (x, y) => page.locator(cell(x, y)).innerText();
const col = async (title) => page.evaluate((t) => [...document.querySelectorAll(".sc-grid thead td")].findIndex((td) => td.textContent.trim() === t) - 1, title);
await page.click('.sc-card[data-open-schedule="camera"]'); await page.waitForTimeout(800);
const loc = await col("Location");
console.log("camera loc col", loc, "before:", await text(loc, 0));
await page.click(cell(loc, 0)); await page.keyboard.type("Lobby West"); await page.keyboard.press("Enter"); await page.waitForTimeout(800);
console.log("after edit:", await text(loc, 0), "| active moved to row 1:", await page.evaluate(() => document.querySelector(".sc-grid td.highlight-selected")?.dataset.y ?? document.querySelector(".sc-grid td.highlight")?.dataset.y));
await page.click('.sc-card[data-open-schedule="door"]'); await page.waitForTimeout(800);
const dloc = await col("Location");
console.log("door grid kind", await page.evaluate(() => document.querySelector(".sc-grid")?.dataset.scheduleGrid), "count", await page.locator(".sc-grid").count());
await page.click(cell(dloc, 0)); await page.keyboard.type("Door Hall"); await page.keyboard.press("Enter"); await page.waitForTimeout(800);
console.log("door after edit:", await text(dloc, 0));
await page.click('.sc-card[data-open-schedule="camera"]'); await page.waitForTimeout(800);
console.log("camera again:", await text(loc, 0), "kind", await page.evaluate(() => document.querySelector(".sc-grid")?.dataset.scheduleGrid));
await page.click(cell(loc, 1)); await page.keyboard.type("Lobby East"); await page.keyboard.press("Enter"); await page.waitForTimeout(800);
console.log("camera row1 edit:", await text(loc, 1));
await page.keyboard.press("Control+z"); await page.waitForTimeout(800);
console.log("after undo row1:", await text(loc, 1), "row0:", await text(loc, 0));
// close the card and reopen
await page.click('.sc-card[data-open-schedule="camera"]'); await page.waitForTimeout(800);
console.log("closed?", await page.locator(".schedule-dock").count());
await page.click('.sc-card[data-open-schedule="camera"]'); await page.waitForTimeout(800);
console.log("reopened row0:", await text(loc, 0), "grids in page:", await page.locator(".sc-grid").count());
console.log("errors:", errs);
await browser.close();
