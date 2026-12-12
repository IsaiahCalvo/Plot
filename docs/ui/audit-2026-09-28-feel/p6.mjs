import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-id],[data-text-shape]")].map(e => e.dataset.shapeId || e.dataset.textShape));
const dlg = () => page.evaluate(() => { const d = document.querySelector("[data-shape-text-dialog], .dialog-backdrop"); return d ? d.innerText.slice(0, 120) : null; });
let b = await ids();
await page.keyboard.press("t"); await wait(page);
log("T", await state(page));
await page.mouse.click(850, 200); await wait(page, 400);
log("after click T", { st: await state(page), dlg: await dlg() });
await shot(page, "p6-text-after-click");
// if in-place editor, type
const active = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200));
log("activeEl", active);
await page.keyboard.type("MDF ROOM"); await wait(page, 200);
await shot(page, "p6-text-typing");
log("typed", { st: await state(page), dlg: await dlg() });
await page.keyboard.press("Enter"); await wait(page, 300);
log("after Enter", { st: await state(page), dlg: await dlg(), new: (await ids()).filter(x => !b.includes(x)) });
await page.keyboard.press("Escape"); await wait(page, 300);
log("after Esc", { st: await state(page), dlg: await dlg(), new: (await ids()).filter(x => !b.includes(x)) });
await shot(page, "p6-text-committed");
const nid = (await ids()).filter(x => !b.includes(x))[0];
if (nid) {
  const r = await rect(page, `[data-text-shape="${nid}"], [data-shape-id="${nid}"]`); log("text box", r);
  await page.mouse.click(1000, 800); await wait(page);
  await page.mouse.dblclick(r.cx, r.cy); await wait(page, 400);
  log("dblclick text", { st: await state(page), dlg: await dlg(), active: await page.evaluate(() => document.activeElement?.tagName) });
  await shot(page, "p6-text-dblclick");
  await page.keyboard.press("Escape"); await wait(page, 300);
  // Enter key on selected text?
  await page.mouse.click(r.cx, r.cy); await wait(page, 300);
  log("click text", await state(page));
  await page.keyboard.press("Enter"); await wait(page, 300);
  log("Enter on selected text", { st: await state(page), dlg: await dlg() });
  await page.keyboard.press("Escape"); await wait(page, 300);
  await page.keyboard.press("F2"); await wait(page, 300);
  log("F2", { dlg: await dlg() });
  await page.keyboard.press("Escape"); await wait(page, 300);
  // start typing with text selected
  await page.mouse.click(r.cx, r.cy); await wait(page, 300);
  await page.keyboard.press("x"); await wait(page, 300);
  log("typing x with text selected", { st: await state(page), dlg: await dlg(), cmd: await page.evaluate(() => document.querySelector("[data-command-line] input, .command-line input")?.value) });
  await page.keyboard.press("Escape"); await wait(page, 300);
}
// Callout
b = await ids();
await page.keyboard.press("Escape");
await page.keyboard.press("k"); await wait(page);
log("K", await state(page));
await page.mouse.click(700, 400); await wait(page, 300);
log("callout click1", { st: await state(page), dlg: await dlg() });
await page.mouse.click(800, 330); await wait(page, 300);
log("callout click2", { st: await state(page), dlg: await dlg() });
await shot(page, "p6-callout");
await page.keyboard.type("SEE NOTE 3"); await wait(page, 200);
await page.keyboard.press("Enter"); await wait(page, 400);
log("callout after enter", { st: await state(page), dlg: await dlg(), new: (await ids()).filter(x => !b.includes(x)) });
await shot(page, "p6-callout-done");
log("errors", errors);
await browser.close();
