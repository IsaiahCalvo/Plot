// W6c: phone on site, the full task: open job, go to B2, find C-2-04, read note 4, fix one thing.
import { open, shot, log, wait, tally, t0, secs, buttons } from "./lib.mjs";
const { browser, page, errors } = await open(390, 844, { touch: true });
const T = t0();
const tap = async (sel) => { tally.clicks++; await page.tap(sel); await wait(page, 450); };
await tap('[data-open-path*="Maple"]'); await page.waitForSelector("[data-viewport]"); await wait(page, 1200);
if (await page.locator('[aria-label="Close the schedule"]:visible').count()) { log("a Schedule card covers the phone on open", "yes: tap X"); await tap('[aria-label="Close the schedule"]'); }
log("landed on", await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId));
await tap('.phone-bottom button:has-text("Sheets")');
await shot(page, "w6c-1-sheets-drawer");
log("sheets drawer", await page.evaluate(() => document.querySelector(".phone-drawer")?.innerText.replace(/\n/g, " | ").slice(0, 300)));
log("search box anywhere?", await page.evaluate(() => [...document.querySelectorAll("input[type=search], input[placeholder*=earch]")].filter((e) => e.getClientRects().length).map((e) => e.placeholder)));
// close drawer, find C-2-04: is it on screen?
await page.keyboard.press("Escape"); await wait(page, 300);
const where = await page.evaluate(() => { const e = [...document.querySelectorAll("[data-device-id]")].find((x) => x.textContent.trim() === "C-2-04"); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), onScreen: b.right > 0 && b.left < 390 && b.bottom > 0 && b.top < 780, fontPx: getComputedStyle(e.querySelector("text, .tag, span") || e).fontSize } ; });
log("C-2-04 on screen?", where);
await shot(page, "w6c-2-plan");
// Stencil drawer on phone has the Unplaced / device list? try it
await tap('.phone-bottom button:has-text("Stencil")');
log("stencil drawer", await page.evaluate(() => document.querySelector(".phone-drawer")?.innerText.replace(/\n/g, " | ").slice(0, 300)));
await shot(page, "w6c-3-stencil-drawer");
await page.keyboard.press("Escape"); await wait(page, 300);
await tap('.phone-bottom button:has-text("File")');
log("file drawer", await page.evaluate(() => document.querySelector(".phone-drawer")?.innerText.replace(/\n/g, " | ").slice(0, 400)));
await shot(page, "w6c-4-file-drawer");
log("time so far", secs(T)); log("tally", tally); log("errors", errors);
await browser.close();
