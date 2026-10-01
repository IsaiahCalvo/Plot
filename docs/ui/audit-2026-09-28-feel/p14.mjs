import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const cam = () => page.evaluate(() => document.querySelector("[data-zoom-value], [data-zoom-readout]")?.textContent.trim());
log("zoom0", await cam());
await page.click('[aria-label="Layers"]'); await wait(page, 400);
log("zoom after layers panel", await cam());
log("layers", await page.evaluate(() => document.querySelector("[data-layers]")?.innerText.replace(/\n+/g, " | ")));
await shot(page, "p14-layers");
// hide Shapes layer
const hideBtns = await page.$$("[data-layer-hide]");
log("hide btns", hideBtns.length);
const lineVis = () => page.evaluate(() => { const e = document.querySelector('[data-shape-id="70b2f688-222e-4b3f-9585-615ec8ecf763"]'); return e ? getComputedStyle(e).display + "/" + getComputedStyle(e).visibility + "/" + e.getClientRects().length : "gone"; });
log("line vis", await lineVis());
for (const b of hideBtns) { const id = await b.getAttribute("data-layer-hide"); if (/shape/i.test(id)) { const rowEl = await page.$(`[data-layer-id="${id}"]`); if (rowEl) await rowEl.hover(); await wait(page, 150); log("hide btn visible after hover", await b.isVisible()); await b.click({ force: true }); await wait(page, 400); log("hid " + id, { line: await lineVis(), undo: (await state(page)).undo }); await page.click(`[data-layer-hide="${id}"]`, { force: true }); await wait(page, 300); log("unhide", await lineVis()); } }
// lock Shapes then try to select line
const lockBtns = await page.$$("[data-layer-lock]");
for (const b of lockBtns) { const id = await b.getAttribute("data-layer-lock"); if (/shape/i.test(id)) { await b.click({ force: true }); await wait(page, 300); await page.mouse.click(445 + 0, 646); await wait(page, 300); log("locked; click line", await state(page)); await page.click(`[data-layer-lock="${id}"]`, { force: true }); await wait(page, 300); } }
// rename layer by dblclick
const row = await page.$("[data-layer-id]");
if (row) { await row.dblclick(); await wait(page, 300); log("dbl layer row", await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.className)); await page.keyboard.press("Escape"); }
// Stencil
await page.click('[aria-label="Stencil"]'); await wait(page, 400);
log("zoom after stencil", await cam());
await shot(page, "p14-stencil");
const tile = await page.$("[data-block-id]");
const tb = await tile.boundingBox();
const dcount = () => page.locator("[data-device-layer] [data-device-id]").count();
const d0 = await dcount();
// drag tile to canvas
await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2); await page.mouse.down();
await page.mouse.move(700, 300, { steps: 12 }); await wait(page, 100);
await shot(page, "p14-stencil-dragging");
log("drag ghost", await page.evaluate(() => [...document.querySelectorAll(".drag-ghost, [data-drag-ghost], .stencil-ghost")].map(e => e.className)));
await page.mouse.move(760, 420, { steps: 6 });
await page.mouse.up(); await wait(page, 600);
log("drag drop", { d0, d1: await dcount(), st: await state(page) });
await shot(page, "p14-after-drop");
// click tile then click canvas
const d1 = await dcount();
await page.click("[data-block-id]"); await wait(page, 300);
log("tile click", { st: await state(page), hint: await page.evaluate(() => document.querySelector("[data-dock-slot]")?.innerText.replace(/\n+/g, " | ")) });
await page.mouse.click(820, 450); await wait(page, 500);
log("click place", { d1, d2: await dcount(), st: await state(page) });
await page.mouse.click(860, 450); await wait(page, 500);
log("click place 2", { d3: await dcount(), st: await state(page) });
await page.keyboard.press("Escape"); await wait(page, 300);
// Libraries
const libTab = await page.$("[data-stencil-tab]:not([aria-selected=true])");
if (libTab) { await libTab.click(); await wait(page, 500); }
await shot(page, "p14-libraries");
log("lib tab", await page.evaluate(() => document.querySelector("[data-library]")?.innerText.replace(/\n+/g, " | ").slice(0, 300)));
const card = await page.$("[data-library] [draggable=true], [data-library-cards-host] button, [data-library-cards-host] [data-symbol-id]");
if (card) { const cb = await card.boundingBox(); const s0 = await page.locator("[data-shape-id]").count(); await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await page.mouse.down(); await page.mouse.move(700, 350, { steps: 12 }); await page.mouse.up(); await wait(page, 600); log("lib drag", { s0, s1: await page.locator("[data-shape-id]").count(), st: await state(page) }); 
  await card.click(); await wait(page, 300); log("lib click", { st: await state(page), hint: await page.evaluate(() => document.querySelector("[data-dock-slot]")?.innerText.replace(/\n+/g, " | ")) }); await page.mouse.click(700, 350); await wait(page, 500); log("lib click place", { s2: await page.locator("[data-shape-id]").count(), st: await state(page) }); }
log("errors", errors);
await browser.close();
