import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
await page.evaluate(() => { window.__ev = []; for (const t of ["click","dblclick","pointerdown"]) document.addEventListener(t, e => window.__ev.push(t + ":" + (e.target.getAttribute?.("data-device-id") ? "device" : e.target.tagName + "." + (e.target.getAttribute("class")||"")).slice(0,40)), true); });
const vp = await rect(page, "[data-viewport]");
const tries = [["empty outside building", vp.x + 900, vp.y + 600], ["inside building empty", vp.x + 500, vp.y + 330], ["on device", 665, 302], ["on shape line", 445, 646]];
for (const [label, x, y] of tries) {
  await page.evaluate(() => (window.__ev = []));
  await page.mouse.dblclick(x, y); await wait(page, 400);
  log(label, { ...(await state(page)), ev: await page.evaluate(() => window.__ev) });
  await page.keyboard.press("Escape"); await wait(page); await page.keyboard.press("Escape"); await wait(page);
}
const tb = await rect(page, "[data-title-block]");
await page.evaluate(() => (window.__ev = []));
await page.mouse.dblclick(tb.cx, tb.cy); await wait(page, 400);
log("tb dbl", { ...(await state(page)), ev: await page.evaluate(() => window.__ev) });
await shot(page, "p3-tb-mode");
await page.keyboard.press("Escape"); await wait(page);
log("tb esc", await state(page));
log("errors", errors);
await browser.close();
