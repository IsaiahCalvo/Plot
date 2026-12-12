// Findings 1 and 5: place a text box by typing in place, then edit it again four ways.
import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const ids = () => page.evaluate(() => [...new Set([...document.querySelectorAll("[data-shape-id],[data-text-shape]")].map((e) => e.dataset.shapeId || e.dataset.textShape))]);
const editor = () => page.evaluate(() => { const t = document.querySelector("[data-text-editor] textarea"); return t ? { value: t.value, focused: document.activeElement === t } : null; });
const textOf = (id) => page.evaluate((i) => document.querySelector(`[data-text-shape="${i}"]`)?.innerText, id);
let before = await ids();
await page.keyboard.press("t"); await page.keyboard.press("Space"); await wait(page);
await page.mouse.click(850, 200); await wait(page, 150);
await page.mouse.click(1000, 250); await wait(page, 400);
log("after 2 clicks", { dialog: await page.$("[data-shape-text-dialog]") !== null, editor: await editor(), st: await state(page) });
await page.keyboard.type("MDF ROOM");
await page.keyboard.press("Enter");
await page.keyboard.type("LEVEL 1");
await shot(page, "t1-typing");
for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
log("Tab x3 stays out of the page", { active: await page.evaluate(() => document.activeElement?.tagName + "." + document.activeElement?.className), editor: await editor() });
let nid = (await ids()).filter((x) => !before.includes(x))[0];
log("placed after Tab", { nid, text: nid && (await textOf(nid)), undo: (await state(page)).undo });
await page.keyboard.press("Escape"); await wait(page);
await page.keyboard.press("Escape"); await wait(page);
const r = await rect(page, `[data-text-shape="${nid}"]`);
// 1: double-click an unselected text box.
await page.mouse.dblclick(r.cx, r.cy); await wait(page, 400);
log("dblclick unselected", { editor: await editor() });
await shot(page, "t1-dblclick-editor");
await page.keyboard.press("End"); await page.keyboard.type(" A");
await page.keyboard.press("Escape"); await wait(page, 400);
log("Esc keeps", { text: await textOf(nid), undo: (await state(page)).undo, tool: (await state(page)).tool });
// 2: selected, Enter.
await page.mouse.click(r.cx, r.cy); await wait(page, 300);
await page.keyboard.press("Enter"); await wait(page, 300);
log("Enter on selected", { editor: await editor() });
await page.keyboard.press("End"); await page.keyboard.type("B");
await page.mouse.click(1100, 700); await wait(page, 400);
log("click outside commits", { text: await textOf(nid), undo: (await state(page)).undo });
// 3: right-click menu.
await page.mouse.click(r.cx, r.cy); await wait(page, 300);
await page.mouse.click(r.cx, r.cy, { button: "right" }); await wait(page, 300);
log("menu rows", await page.evaluate(() => [...document.querySelectorAll(".canvas-menu [data-canvas-item]")].slice(0, 3).map((b) => b.innerText.trim())));
await shot(page, "t1-menu");
await page.click('[data-canvas-item="edit-text"]'); await wait(page, 300);
log("menu Edit text", { editor: await editor() });
await page.keyboard.press("Control+Enter"); await wait(page, 300);
// 4: right panel.
await page.mouse.click(r.cx, r.cy); await wait(page, 300);
const panel = await page.$("[data-pp-text]");
log("panel field", panel ? await panel.inputValue() : null);
await shot(page, "t1-panel");
if (panel) { await panel.fill("MDF ROOM 101"); await page.keyboard.press("Tab"); await wait(page, 400); }
log("panel edit", { text: await textOf(nid), undo: (await state(page)).undo });
// Undo, step by step.
await page.mouse.click(1100, 700); await wait(page, 200);
for (let i = 0; i < 4; i++) { await page.keyboard.press("Control+z"); await wait(page, 300); log("undo " + i, { text: await textOf(nid), next: (await state(page)).undo }); }
// Esc on a brand-new empty box places nothing.
before = await ids();
await page.keyboard.press("t"); await page.keyboard.press("Space"); await wait(page);
await page.mouse.click(850, 450); await page.mouse.click(950, 500); await wait(page, 300);
await page.keyboard.press("Escape"); await wait(page, 300);
log("empty new box", { added: (await ids()).filter((x) => !before.includes(x)).length, tool: (await state(page)).tool });
log("errors", errors);
await browser.close();
