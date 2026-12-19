import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
log("s0", await state(page));
const vp = await rect(page, "[data-viewport]"); log("vp", vp);
const devs = await page.evaluate(() => [...document.querySelectorAll("[data-device-id]")].map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.deviceId, x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2), w: Math.round(r.width) }; }));
log("devs", devs);
const shapes = await page.evaluate(() => [...document.querySelectorAll("[data-shape-id]")].map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.shapeId, tag: e.tagName, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
log("shapes", shapes);
// single click on device in Sheet mode
const d = devs.find(x => x.id) ;
await page.mouse.click(d.x, d.y); await wait(page, 300);
log("after 1 click on device (sheet mode)", await state(page));
await page.mouse.click(d.x, d.y); await wait(page, 300);
log("after 2nd click on device", await state(page));
await shot(page, "p2-device-click");
await page.keyboard.press("Escape"); await wait(page);
log("esc1", await state(page));
await page.keyboard.press("Escape"); await wait(page);
log("esc2", await state(page));
// dblclick viewport empty area
await page.mouse.dblclick(vp.x + 500, vp.y + 450); await wait(page, 300);
log("dbl empty vp", await state(page));
await page.keyboard.press("Escape"); await wait(page);
log("esc", await state(page));
// click title block
const tb = await rect(page, "[data-title-block]");
await page.mouse.click(tb.cx, tb.cy); await wait(page, 300);
log("click tb", await state(page)); await shot(page, "p2-tb");
await page.keyboard.press("Escape"); await wait(page);
log("esc tb", await state(page));
// click margin paper
const paper = await rect(page, "[data-paper]"); log("paper", paper);
await page.mouse.click(paper.x + 5, paper.y + paper.h - 5); await wait(page);
log("click paper margin", await state(page));
// click off-paper
await page.mouse.click(paper.x + 300, paper.y + paper.h + 30); await wait(page);
log("click desk off paper", await state(page));
log("errors", errors);
await browser.close();
