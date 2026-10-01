// Finding 11, then Issue: Tab stops, overflow warning, the revision row filling
// itself, and the issued PDF (its note text is read back by a3-pdf.py).
import { open, shot, log, wait, clickXY, type, key, tally, S } from "./lib.mjs";
import { execSync } from "node:child_process";
execSync(`rm -rf "${S}/jobs/Maple Walk" && cp -r "${S}/maple-walk-notes" "${S}/jobs/Maple Walk"`);
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple Walk"]'); await wait(page, 2000);
await page.keyboard.press("Escape"); await wait(page, 150); await page.keyboard.press("Control+0"); await wait(page, 500);
const f = await page.evaluate(() => { const e = document.querySelector('[data-title-block] [data-field="systemsDescription"]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await clickXY(page, f.x, f.y, { clickCount: 2 }); await wait(page, 500);
await type(page, "Security and Access Control"); await wait(page, 300);
const warning = () => page.evaluate(() => document.querySelector("[data-status-warning]")?.innerText ?? null);
log("warning after a long Systems Description", await warning());
const cur = () => page.evaluate(() => document.activeElement?.dataset?.field);
const stops = [];
for (let i = 0; i < 10; i++) { await key(page, "Tab"); await wait(page, 80); stops.push(await cur()); }
log("Tab stops", stops);
// Back to Systems Description and shorten it so it fits.
const sd = await page.evaluate(() => { const e = document.querySelector('[data-title-block] [data-field="systemsDescription"]'); e.focus(); return true; });
await key(page, "Control+a"); await type(page, "Security"); await wait(page, 300);
log("warning after 'Security'", await warning());
// Revision row 1: type only the description; #, date and initials fill in.
await page.evaluate(() => document.querySelector('[data-title-block] [data-field="revision-0-description"]')?.focus());
await type(page, "Issued for review"); await wait(page, 200);
const row = () => page.evaluate(() => ["number", "date", "description", "by"].map((c) => document.querySelector(`[data-title-block] [data-field="revision-0-${c}"]`)?.innerText));
log("revision row 1 after typing its description", await row());
await page.evaluate(() => document.querySelector('[data-title-block] [data-field="revision-0-by"]')?.focus());
await type(page, "IC"); await wait(page, 100);
log("warning with revision # 0", await warning());
await page.evaluate(() => document.querySelector('[data-title-block] [data-field="revision-1-description"]')?.focus());
await type(page, "Added cameras"); await wait(page, 200);
log("revision row 2 after typing its description", await page.evaluate(() => ["number", "date", "description", "by"].map((c) => document.querySelector(`[data-title-block] [data-field="revision-1-${c}"]`)?.innerText)));
await shot(page, "a3-1-title-block");
await page.keyboard.press("Escape"); await wait(page, 600);
await page.click('button:has-text("Issue")'); await wait(page, 500);
await shot(page, "a3-2-issue-dialog");
log("issue dialog", await page.evaluate(() => document.querySelector(".print-dialog")?.innerText.replace(/\n/g, " | ")));
const dl = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
await page.click('button:has-text("Issue PDF")');
const d = await dl;
if (d) await d.saveAs(`${S}/walk-issued.pdf`);
await wait(page, 600);
log("issue toast", await page.evaluate(() => document.querySelector(".toast")?.innerText));
await shot(page, "a3-3-issued");
log("tally", tally); log("errors", errors);
await browser.close();
