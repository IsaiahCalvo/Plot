// Desktop walk, 1440x900: try to break in-place text.
import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const texts = () => page.evaluate(() => [...document.querySelectorAll("[data-text-shape]")].map((e) => ({ id: e.dataset.textShape, t: e.innerText })));
const editor = () => page.evaluate(() => { const t = document.querySelector("[data-text-editor] textarea"); return t ? { value: t.value, focused: document.activeElement === t } : null; });
const place = async (cmd, pts, words) => {
  await page.keyboard.type(cmd); await page.keyboard.press("Space"); await wait(page, 200);
  for (const [x, y] of pts) { await page.mouse.click(x, y); await wait(page, 150); }
  await wait(page, 200); await page.keyboard.type(words); await page.keyboard.press("Escape"); await wait(page, 300);
  await page.keyboard.press("Escape"); await wait(page, 150);
};
await place("t", [[850, 200], [1000, 250]], "ONE");
await place("k", [[700, 400], [800, 330], [900, 370]], "TWO");
log("placed", await texts());
const [one, two] = await texts();
// Double-click the Callout's leader line, not its box.
await page.mouse.dblclick(750, 385); await wait(page, 400);
log("dblclick callout leader", await editor());
await page.keyboard.press("Escape"); await wait(page, 200);
// Delete and Backspace inside the editor edit the text, not the shape.
const r1 = await rect(page, `[data-text-shape="${one.id}"]`);
await page.mouse.dblclick(r1.cx, r1.cy); await wait(page, 300);
await page.keyboard.press("End"); await page.keyboard.press("Backspace"); await page.keyboard.press("Delete");
await page.keyboard.type("x"); await page.keyboard.press(" ");
log("keys stay in the editor", { editor: await editor(), tool: (await state(page)).tool, count: (await texts()).length });
// Ctrl+wheel zoom while typing: the editor rides along and keeps its text.
await page.mouse.move(700, 500); await page.keyboard.down("Control"); await page.mouse.wheel(0, -200); await page.keyboard.up("Control"); await wait(page, 400);
log("after zoom", { editor: await editor(), box: await rect(page, "[data-text-editor]") });
await shot(page, "walk-zoomed-editor");
await page.keyboard.press("Control+0"); await wait(page, 400);
// Clicking another text box commits the first and selects the second.
const r2 = await rect(page, `[data-text-shape="${two.id}"]`);
await page.mouse.click(r2.cx, r2.cy); await wait(page, 400);
log("clicked other text", { texts: await texts(), editor: await editor(), sel: (await state(page)).undo });
// Emptying an existing box and leaving keeps its old text.
await page.keyboard.press("F2"); await wait(page, 300);
await page.keyboard.press("Control+a"); await page.keyboard.press("Backspace"); await page.keyboard.press("Escape"); await wait(page, 300);
log("emptied then Esc", await texts());
// Editor open, then a full repaint (Undo button pressed elsewhere is a click away; use a status toast instead).
await page.keyboard.press("F2"); await wait(page, 300);
await page.keyboard.type(" MORE");
await page.evaluate(() => window.dispatchEvent(new Event("resize"))); await wait(page, 300);
log("after a repaint", await editor());
await page.keyboard.press("Tab"); await wait(page, 300);
log("Tab commits", { texts: await texts(), active: await page.evaluate(() => document.activeElement?.className) });
await shot(page, "walk-desktop-end");
log("errors", errors);
await browser.close();
