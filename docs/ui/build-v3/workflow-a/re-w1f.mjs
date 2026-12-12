// Re-run of the audit probe w1f.mjs against the fixed build.
// W1 step 4 again: calibrate, this time clicking into the Length field first.
import { open, shot, log, wait, visibleText, click, clickXY, type, key, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
const T = t0();
await click(page, '[aria-label="Calibrate Drawing Scale"] >> visible=true'); await wait(page, 400);
await clickXY(page, 444, 211); await wait(page, 200);
await clickXY(page, 975, 211); await wait(page, 400);
const setBtn = await page.evaluate(() => { const b = document.querySelector("[data-calibrate-apply-btn]"); if (!b) return null; const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { x: r.x, y: r.y, w: r.width, h: r.height, topmost: top === b || b.contains(top), topIs: top?.className }; });
log("Set scale button box / is it on top", setBtn);
await click(page, "[data-calibrate-length]");
await type(page, "120'"); await wait(page, 200);
log("preview", await page.evaluate(() => document.querySelector("[data-calibrate-preview]")?.textContent));
await shot(page, "re-w1f-1-typed");
await key(page, "Enter"); await wait(page, 800);
await shot(page, "re-w1f-2-scaled");
log("tb scale", (await visibleText(page)).match(/Drawing Scale\n[^\n]*/)?.[0]);
log("status", await page.evaluate(() => document.querySelector(".status-strip, [data-status]")?.innerText?.replace(/\n/g, " ")));
log("tally", tally); log("time", secs(T)); log("errors", errors);
await browser.close();
