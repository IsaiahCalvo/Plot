import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const ids = () => page.evaluate(() => [...new Set([...document.querySelectorAll("[data-shape-id],[data-text-shape]")].map(e => e.dataset.shapeId || e.dataset.textShape))]);
const dlg = () => page.evaluate(() => { const d = document.querySelector("[data-shape-text-dialog], .dialog-backdrop"); return d ? d.innerText.replace(/\n+/g," | ").slice(0, 160) : null; });
let b = await ids();
await page.keyboard.press("t"); await wait(page);
await page.mouse.click(850, 200); await wait(page, 200);
await page.mouse.click(950, 240); await wait(page, 400);
log("after 2 clicks T", { st: await state(page), dlg: await dlg(), active: await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)) });
await shot(page, "p7-text-dialog");
await page.keyboard.type("MDF ROOM"); 
await page.keyboard.press("Enter"); await wait(page, 300);
log("Enter in textarea", { dlg: await dlg(), val: await page.evaluate(() => document.querySelector("[data-shape-text-field]")?.value) });
await page.keyboard.press("Control+Enter"); await wait(page, 300);
log("Ctrl+Enter", { dlg: await dlg() });
const apply = await page.$("[data-shape-text-apply]"); if (apply) { await apply.click(); await wait(page, 500); }
const nid = (await ids()).filter(x => !b.includes(x))[0];
log("placed", { nid, st: await state(page) });
await shot(page, "p7-text-placed");
const r = await rect(page, `[data-text-shape="${nid}"]`) || await rect(page, `[data-shape-id="${nid}"]`); log("text rect", r);
await page.keyboard.press("Escape"); await wait(page);
await page.mouse.click(1000, 800); await wait(page);
await page.mouse.dblclick(r.cx, r.cy); await wait(page, 500);
log("dblclick text", { st: await state(page), dlg: await dlg() });
await shot(page, "p7-text-dbl");
if (await dlg()) { await page.keyboard.press("Escape"); await wait(page); }
// try on already-selected text
await page.mouse.click(r.cx, r.cy); await wait(page, 300);
await page.mouse.dblclick(r.cx, r.cy); await wait(page, 500);
log("dblclick selected text", { st: await state(page), dlg: await dlg() });
if (await dlg()) { await page.keyboard.press("Escape"); await wait(page); }
// how do I edit? Properties panel?
await page.mouse.click(r.cx, r.cy); await wait(page, 300);
log("props", await page.evaluate(() => document.querySelector("[data-props-body]")?.innerText.replace(/\n+/g, " | ")));
await shot(page, "p7-text-selected");
// resize text box handles
log("handles", await page.evaluate(() => [...document.querySelectorAll("[data-handle]")].filter(e => e.getClientRects().length).map(e => e.dataset.handle)));
// Callout: K, click, click
b = await ids();
await page.keyboard.press("Escape"); await wait(page);
await page.keyboard.press("k"); await wait(page);
log("K hint", await page.evaluate(() => document.querySelector(".command-bar, [data-dock-slot]")?.innerText.replace(/\n+/g, " | ")));
await page.mouse.click(700, 400); await wait(page, 300);
log("K after 1", await page.evaluate(() => document.querySelector(".command-bar, [data-dock-slot]")?.innerText.replace(/\n+/g, " | ")));
await page.mouse.click(800, 330); await wait(page, 300);
log("K after 2", { hint: await page.evaluate(() => document.querySelector(".command-bar, [data-dock-slot]")?.innerText.replace(/\n+/g, " | ")), dlg: await dlg() });
await page.mouse.click(880, 360); await wait(page, 300);
log("K after 3", { hint: await page.evaluate(() => document.querySelector(".command-bar, [data-dock-slot]")?.innerText.replace(/\n+/g, " | ")), dlg: await dlg() });
await shot(page, "p7-callout");
if (await dlg()) { await page.keyboard.type("SEE NOTE 3"); await page.click("[data-shape-text-apply]"); await wait(page, 500); }
const cid = (await ids()).filter(x => !b.includes(x))[0];
log("callout", { cid, st: await state(page) });
await shot(page, "p7-callout-done");
log("handles", await page.evaluate(() => [...document.querySelectorAll("[data-handle]")].filter(e => e.getClientRects().length).map(e => e.dataset.handle)));
// undo text edit chain
for (let i = 0; i < 3; i++) { await page.keyboard.press("Control+z"); await wait(page, 300); log("undo" + i, (await state(page)).undo); }
log("errors", errors);
await browser.close();
