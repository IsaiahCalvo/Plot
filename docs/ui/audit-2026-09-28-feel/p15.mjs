import { openJob, shot, log, wait, state, rect, startFrames, stopFrames } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const vp = await rect(page, "[data-viewport]");
await page.mouse.dblclick(vp.x + 900, vp.y + 600); await wait(page, 400);
log("enter vp", await state(page));
await shot(page, "p15-viewport");
// click device once in viewport mode
await page.mouse.click(665, 302); await wait(page, 300);
log("click dev in vp", await state(page));
// drag empty in viewport: marquee or pan?
await page.mouse.move(850, 480); await page.mouse.down(); await page.mouse.move(950, 560, { steps: 8 });
log("drag empty in vp mid", await page.evaluate(() => ({ pick: document.querySelector("[data-pick-overlay] rect")?.getAttribute("class"), desk: document.querySelector("[data-desk]").className })));
await page.mouse.up(); await wait(page, 300);
// wheel in viewport mode (brief)
const w0 = await page.evaluate(() => document.querySelector("[data-viewport-world]")?.getAttribute("style") || document.querySelector("[data-viewport-world]")?.getAttribute("transform"));
await startFrames(page);
for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -40); await wait(page, 16); }
await wait(page, 300);
log("wheel frames vp", await stopFrames(page));
await shot(page, "p15-vp-wheel");
// Esc out
await page.keyboard.press("Escape"); await wait(page, 300);
log("esc 1", await state(page));
await page.keyboard.press("Escape"); await wait(page, 300);
log("esc 2", await state(page));
// click outside the viewport exits?
await page.mouse.dblclick(vp.x + 900, vp.y + 600); await wait(page, 300);
await page.mouse.click(1120, 400); await wait(page, 300);
log("click title block while in vp", await state(page));
await page.keyboard.press("Escape"); await wait(page, 300);
// title block mode edit
const tb = await rect(page, "[data-title-block]");
await page.mouse.dblclick(tb.cx, tb.cy); await wait(page, 400);
log("tb mode", await state(page));
const fields = await page.evaluate(() => [...document.querySelectorAll("[data-title-block] [contenteditable], [data-title-block] input")].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { f: e.dataset.field || e.dataset.tbField || e.name, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), h: Math.round(r.height), t: (e.value ?? e.textContent).slice(0, 20) }; }));
log("tb fields", fields);
await shot(page, "p15-tb-mode");
const f = fields.find(x => x.w > 10);
if (f) {
  await page.mouse.click(f.x, f.y); await wait(page, 300);
  log("click field", await page.evaluate(() => document.activeElement?.tagName + ":" + (document.activeElement?.dataset.field || "") + " sel=" + window.getSelection()?.toString()));
  await page.keyboard.type("ZZ"); await wait(page, 300);
  log("typed ZZ", { st: await state(page), txt: await page.evaluate(() => document.activeElement?.textContent || document.activeElement?.value) });
  await page.keyboard.press("Tab"); await wait(page, 300);
  log("tab", await page.evaluate(() => document.activeElement?.tagName + ":" + (document.activeElement?.dataset.field || document.activeElement?.className)));
  await page.keyboard.press("Escape"); await wait(page, 300);
  log("esc from field", await state(page));
  await page.keyboard.press("Control+z"); await wait(page, 400);
  log("undo", await state(page));
}
log("errors", errors);
await browser.close();
