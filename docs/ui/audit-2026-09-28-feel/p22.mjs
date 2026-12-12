import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-id]")].map(e => e.dataset.shapeId));
const b = await ids();
await page.keyboard.press("r"); await page.mouse.click(820, 520); await page.mouse.click(960, 640); await wait(page, 500);
const A = (await ids()).filter(x => !b.includes(x))[0];
const r0 = await rect(page, `[data-shape-id="${A}"]`);
// Esc mid-drag
await page.mouse.move(821, 580); await page.mouse.down(); await page.mouse.move(900, 620, { steps: 8 });
await page.keyboard.press("Escape"); await wait(page, 100);
const mid = await rect(page, `[data-shape-id="${A}"]`);
await page.mouse.move(920, 640, { steps: 3 });
await page.mouse.up(); await wait(page, 500);
log("esc mid-drag", { r0, mid, end: await rect(page, `[data-shape-id="${A}"]`), st: await state(page) });
await page.keyboard.press("Control+z"); await wait(page, 400);
// props field editing: W
await page.mouse.click(821, 580); await wait(page, 300);
const fields = await page.evaluate(() => [...document.querySelectorAll("[data-props-body] input")].filter(e => e.getClientRects().length).map(e => ({ n: e.name || e.getAttribute("aria-label") || e.dataset.ppEdit || e.className, v: e.value })));
log("prop inputs", fields);
const inp = await page.$$("[data-props-body] input");
const vis = []; for (const i of inp) if (await i.isVisible()) vis.push(i);
const w = vis[2];
if (w) {
  await w.click({ clickCount: 3 }); await page.keyboard.type("5"); await wait(page, 300);
  log("typed 5 in W, focus kept?", await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.value));
  await page.keyboard.type("0"); await wait(page, 300);
  log("typed 0", await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.value));
  await page.keyboard.press("Tab"); await wait(page, 400);
  log("Tab from W", { a: await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.value + ":" + document.activeElement?.className), box: await rect(page, `[data-shape-id="${A}"]`), undo: (await state(page)).undo });
  await page.keyboard.type("2"); await page.keyboard.press("Enter"); await wait(page, 400);
  log("H=2 Enter", { a: await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.className), box: await rect(page, `[data-shape-id="${A}"]`), undo: (await state(page)).undo });
  // Ctrl+Z while focus in prop field
  await w.click(); await page.keyboard.press("Control+z"); await wait(page, 400);
  log("ctrl+z in field", { box: await rect(page, `[data-shape-id="${A}"]`), undo: (await state(page)).undo, a: await page.evaluate(() => document.activeElement?.tagName) });
}
// Focus trap text dialog
await page.keyboard.press("Escape"); await page.mouse.click(1000, 800);
await page.keyboard.press("t"); await page.mouse.click(850, 200); await page.mouse.click(950, 240); await wait(page, 400);
const seq = [];
for (let i = 0; i < 5; i++) { await page.keyboard.press("Tab"); seq.push(await page.evaluate(() => { const a = document.activeElement; return a.tagName + (a.closest("[data-shape-text-dialog]") ? "(in)" : "(OUT:" + (a.getAttribute("aria-label") || a.className) + ")"); })); }
log("tab cycle in text dialog", seq);
await page.keyboard.press("Escape"); await wait(page, 200);
// Title block undo granularity
const tb = await rect(page, "[data-title-block]");
await page.mouse.dblclick(tb.cx, tb.cy); await wait(page, 400);
await page.mouse.click(1127, 591); await page.keyboard.type("ABCDE"); await wait(page, 300);
await page.keyboard.press("Escape"); await wait(page, 400);
let n = 0; while (n < 10) { const u = (await state(page)).undo; if (!/title block/.test(u || "")) break; await page.keyboard.press("Control+z"); await wait(page, 250); n++; }
log("undos to revert 5 chars in title block", n);
log("errors", errors);
await browser.close();
