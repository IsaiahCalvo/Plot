// Round 5 walk, phone 390x844 with touch: sheet numbers, text at paper size, casing, rename, Door Schedule.
import { execSync } from "node:child_process";
import { open, openJob, shot, log, wait } from "./lib.mjs";
const JOBS = process.env.R5_JOBS;
execSync(`cp "${process.env.R5_DEMO}" "${JOBS}/Demo Office/Demo Office.plt"`);
const { browser, page, errors } = await open(390, 844, { touch: true });
await openJob(page, "Demo Office");
log("chip", await page.evaluate(() => document.querySelector(".phone-chip")?.textContent.trim()));
await page.tap(".phone-chip"); await wait(page, 500);
log("sheet rows", await page.evaluate(() => [...document.querySelectorAll(".sl-row")].filter((r) => r.getBoundingClientRect().width > 0).map((r) => r.textContent.replace(/\s+/g, " ").trim())));
await shot(page, "20-sheets-list-390");
await page.locator('.sl-row[data-open-sheet="B2"]').filter({ visible: true }).first().tap(); await wait(page, 1200);
if (await page.locator(".phone-chip[aria-expanded='true'], [data-phone-stop='sheets'][aria-expanded='true']").count()) { await page.tap(".phone-chip"); await wait(page, 400); }
await shot(page, "21-site-plan-390");
log("page overflow", await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, w: innerWidth })));
log("text fits", await page.evaluate(() => [...document.querySelectorAll(".shape-text")].map((n) => { const b = n.getBoundingClientRect(); const t = n.firstElementChild.getBoundingClientRect(); return t.bottom <= b.bottom + 0.5 && t.right <= b.right + 0.5; })));
// Open the properties stop and rename the Sheet there.
await page.tap('[data-phone-stop="layers"]'); await wait(page, 400);
const props = page.locator('[data-phone-pane="props"]').filter({ visible: true });
if (await props.count()) { await props.first().tap(); await wait(page, 400); }
const name = page.locator('[data-pp-edit="sheet-name"]').filter({ visible: true });
log("name field visible", await name.count());
if (await name.count()) {
  await name.first().tap(); await page.keyboard.press("Control+a"); await page.keyboard.type("Roof and Lot"); await wait(page, 150);
  await shot(page, "22-rename-panel-390");
  await page.keyboard.press("Enter"); await wait(page, 700);
  log("chip and title after rename", await page.evaluate(() => ({ chip: document.querySelector(".phone-chip")?.textContent.trim(), field: document.querySelector('[data-pp-edit="sheet-name"]')?.value })));
}
log("errors", errors);
await browser.close();
