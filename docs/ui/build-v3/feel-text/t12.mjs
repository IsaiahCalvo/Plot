// Finding 12 (audit p22 tail): title block typing is one undo step per field edit.
import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
let fieldName = null;
const title = () => page.evaluate((n) => document.querySelector(`[data-field="${n}"]`)?.textContent, fieldName);
const tb = await rect(page, "[data-title-block]");
await page.mouse.dblclick(tb.cx, tb.cy); await wait(page, 400);
await page.mouse.click(1127, 591); await wait(page, 200);
fieldName = await page.evaluate(() => document.activeElement?.closest("[data-field]")?.dataset.field ?? null);
const before = await title();
await page.keyboard.press("End");
await page.keyboard.type("ABCDE"); await wait(page, 300);
await shot(page, "t12-typing");
await page.keyboard.press("Escape"); await wait(page, 400);
log("typed", { fieldName, before, after: await title(), undo: (await state(page)).undo });
let n = 0;
while (n < 10) { const u = (await state(page)).undo; if (!/title block/i.test(u || "")) break; await page.keyboard.press("Control+z"); await wait(page, 250); n++; }
log("Ctrl+Z presses to take back ABCDE", n);
log("title after undo", { now: await title(), redo: (await state(page)).redo });
// Two fields in one visit: two steps.
await page.mouse.dblclick(tb.cx, tb.cy); await wait(page, 400);
await page.mouse.click(1127, 591); await page.keyboard.press("End"); await page.keyboard.type("XY"); await wait(page, 150);
await page.keyboard.press("Tab"); await page.keyboard.press("End"); await page.keyboard.type("Z"); await wait(page, 150);
await page.keyboard.press("Escape"); await wait(page, 400);
n = 0;
while (n < 10) { const u = (await state(page)).undo; if (!/title block/i.test(u || "")) break; await page.keyboard.press("Control+z"); await wait(page, 250); n++; }
log("two fields edited, undo steps", n);
log("errors", errors);
await browser.close();
