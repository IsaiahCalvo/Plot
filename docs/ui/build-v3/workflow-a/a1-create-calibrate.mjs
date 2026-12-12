// Findings 14 and 10: create a Project typing the folder only, land on B1 with
// "Place floor plan", place the PDF, then calibrate without clicking the Length field.
import { open, shot, log, wait, click, clickXY, type, key, tally, PDF, S } from "./lib.mjs";
import { execSync } from "node:child_process";
execSync(`rm -rf "${S}/jobs/Maple Walk"`);
const { browser, page, errors } = await open();
await click(page, "[data-empty-create]"); await wait(page, 300);
await type(page, "Maple Walk");
log("project name prefilled from folder", await page.inputValue("#project-name"));
await shot(page, "a1-1-create-dialog");
await key(page, "Enter");
await page.waitForSelector("[data-desk='sheet']", { timeout: 15000 }); await wait(page, 800);
log("landed on", await page.evaluate(() => ({ sheet: document.querySelector("[data-desk]")?.dataset.sheetId, placeFloorPlan: !!document.querySelector("[data-viewport-empty]"), toast: document.querySelector(".toast, [data-status]")?.innerText })));
log("Issue enabled", await page.evaluate(() => !document.querySelector("#print-set")?.disabled));
await shot(page, "a1-2-landed");
const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByText("Place floor plan", { exact: true }).last().click()]);
await chooser.setFiles(PDF); await wait(page, 2500);
await click(page, '[aria-label="Calibrate Drawing Scale"] >> visible=true'); await wait(page, 400);
// The 120'-0" dimension ends at this zoom (same spots as the audit's setup).
await clickXY(page, 444, 211); await wait(page, 200);
await clickXY(page, 975, 211); await wait(page, 500);
log("focus after 2nd point", await page.evaluate(() => document.activeElement?.dataset?.calibrateLength !== undefined ? "Length field" : document.activeElement?.tagName));
await type(page, "120'"); await wait(page, 250);
log("preview", await page.evaluate(() => document.querySelector("[data-calibrate-preview]")?.textContent));
log("snap offer", await page.evaluate(() => document.querySelector("[data-calibrate-snap]")?.textContent));
const tops = await page.evaluate(() => ["[data-calibrate-apply-btn]", "[data-calibrate-cancel]", "[data-calibrate-snap]"].map((sel) => { const b = document.querySelector(sel); if (!b) return [sel, "missing"]; const r = b.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [sel, t === b || b.contains(t) ? "on top" : "covered by " + t?.className]; }));
log("buttons clear of the edit bar", tops);
await shot(page, "a1-3-calibrate-typed");
await click(page, "[data-calibrate-snap]"); await wait(page, 1200);
log("Drawing Scale in title block", await page.evaluate(() => document.querySelector('[data-title-block] [data-field="drawingScale"]')?.innerText));
log("status", await page.evaluate(() => document.querySelector(".status-strip")?.innerText.replace(/\n/g, " ")));
log("calibration line still drawn", await page.evaluate(() => document.querySelectorAll(".calibrate-line").length));
await page.keyboard.press("Escape"); await wait(page, 300);
await shot(page, "a1-4-snapped");
log("tally", tally); log("errors", errors);
await browser.close();
execSync(`rm -rf "${S}/maple-walk-snap" && cp -r "${S}/jobs/Maple Walk" "${S}/maple-walk-snap"`);
