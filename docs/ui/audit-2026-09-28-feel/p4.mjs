import { openJob, shot, log, wait, state, rect, startFrames, stopFrames } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const shapeIds = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-id]")].map(e => e.dataset.shapeId));
const before = await shapeIds();
// Undo baseline after a double-click on the line
await page.mouse.dblclick(445, 646); await wait(page, 700);
log("after dblclick line", await state(page));
await page.keyboard.press("Escape"); await wait(page);
// Draw rectangle by key R then click-click in Sheet mode (on paper, outside vp? inside vp)
await page.keyboard.press("r"); await wait(page);
log("after R", await state(page));
await page.mouse.click(820, 520); await wait(page, 100);
await page.mouse.move(900, 580, { steps: 5 }); await wait(page, 100);
await shot(page, "p4-rect-rubber");
await page.mouse.click(960, 640); await wait(page, 500);
let after = await shapeIds();
log("rect click-click new", after.filter(x => !before.includes(x)));
log("state", await state(page));
await shot(page, "p4-rect-drawn");
// Now try drag-to-draw rectangle
await page.keyboard.press("Escape"); await wait(page);
await page.keyboard.press("r"); await wait(page);
const b2 = await shapeIds();
await page.mouse.move(820, 150); await page.mouse.down(); await page.mouse.move(900, 200, { steps: 8 }); await page.mouse.move(960, 230, { steps: 8 }); await page.mouse.up(); await wait(page, 500);
log("rect drag new", (await shapeIds()).filter(x => !b2.includes(x)));
log("state after drag-draw", await state(page));
await page.keyboard.press("Escape"); await wait(page); await page.keyboard.press("Escape"); await wait(page);
// click inside rect interior
const nid = after.filter(x => !before.includes(x))[0];
const r = await rect(page, `[data-shape-id="${nid}"]`); log("rect box", r);
await page.mouse.click(r.cx, r.cy); await wait(page, 300);
log("click interior", await state(page));
await page.mouse.click(r.x + 1, r.cy); await wait(page, 300);
log("click edge", await state(page));
// hover highlight?
await page.mouse.move(10, 10); await wait(page, 100);
await page.mouse.move(r.x + 1, r.cy + 10); await wait(page, 150);
log("hover", await page.evaluate((id) => { const e = document.querySelector(`[data-shape-id="${id}"] .shape-stroke, [data-shape-id="${id}"] path, [data-shape-id="${id}"] rect`); return e ? getComputedStyle(e).stroke : null; }, nid));
// drag edge to move, with frame timing
await startFrames(page);
const t0 = Date.now();
await page.mouse.move(r.x + 1, r.cy); await page.mouse.down();
for (let i = 1; i <= 30; i++) await page.mouse.move(r.x + 1 + i * 3, r.cy + i * 2);
const tMove = Date.now() - t0;
await shot(page, "p4-rect-moving");
await page.mouse.up(); await wait(page, 500);
log("move frames", { ...(await stopFrames(page)), tMove });
const r2 = await rect(page, `[data-shape-id="${nid}"]`); log("rect after move", r2);
log("state after move", await state(page));
// resize by corner handle
const hs = await page.evaluate(() => [...document.querySelectorAll("[data-handle]")].filter(e => e.getClientRects().length).map(e => { const b = e.getBoundingClientRect(); return { h: e.dataset.handle, x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), w: Math.round(b.width), cls: e.getAttribute("class") }; }));
log("handles", hs);
await shot(page, "p4-rect-selected");
const br = hs.find(h => /se|br|corner-2|bottom-right/.test(h.h)) || hs[2];
if (br) {
  await startFrames(page);
  await page.mouse.move(br.x, br.y); await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(br.x + i * 3, br.y + i * 2);
  await page.mouse.up(); await wait(page, 500);
  log("resize frames", await stopFrames(page));
  log("rect after resize", await rect(page, `[data-shape-id="${nid}"]`));
}
log("state", await state(page));
// Undo x3
for (let i = 0; i < 4; i++) { await page.keyboard.press("Control+z"); await wait(page, 350); log("undo" + i, { ...(await state(page)), box: await rect(page, `[data-shape-id="${nid}"]`) }); }
for (let i = 0; i < 2; i++) { await page.keyboard.press("Control+Shift+z"); await wait(page, 350); log("redo" + i, { ...(await state(page)), box: await rect(page, `[data-shape-id="${nid}"]`) }); }
await page.keyboard.press("Control+y"); await wait(page, 350); log("ctrl+y", { ...(await state(page)), box: await rect(page, `[data-shape-id="${nid}"]`) });
log("errors", errors);
await browser.close();
