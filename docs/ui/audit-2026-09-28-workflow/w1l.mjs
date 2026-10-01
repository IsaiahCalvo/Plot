// W1 step 7: title block fields and one revision row, keyboard-first (double-click, type, Tab...).
import { open, shot, log, wait, click, clickXY, type, key, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.keyboard.press("Escape"); await wait(page, 200); await page.keyboard.press("Escape"); await wait(page, 200);
await page.keyboard.press("Control+0"); await wait(page, 500);
await shot(page, "w1l-0-fit");
const T = t0();
const f = await page.evaluate(() => { const e = document.querySelector('[data-title-block] [data-field="systemsDescription"], [data-title-block] [data-field]'); const r = e.getBoundingClientRect(); return { name: e.dataset.field, x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
log("first field", f);
log("field order", await page.evaluate(() => [...document.querySelectorAll("[data-title-block] [data-field]")].map((e) => e.dataset.field)));
await clickXY(page, f.x, f.y, { clickCount: 2 }); await wait(page, 600);
await shot(page, "w1l-1-tb-mode");
log("focus", await page.evaluate(() => { const a = document.activeElement; return a?.dataset?.field || a?.tagName; }));
await type(page, "Security and Access Control"); await wait(page, 200);
log("value typed", await page.evaluate(() => document.activeElement?.innerText));
const seq = [];
for (let i = 0; i < 14; i++) { await key(page, "Tab"); await wait(page, 120); seq.push(await page.evaluate(() => document.activeElement?.dataset?.field || document.activeElement?.tagName + "." + document.activeElement?.className)); }
log("Tab order", seq);
await shot(page, "w1l-2-after-tabs");
log("tally", tally); log("time", secs(T)); log("errors", errors);
await browser.close();
