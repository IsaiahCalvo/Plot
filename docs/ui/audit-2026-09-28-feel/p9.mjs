import { openJob, shot, log, wait, state, rect, startFrames, stopFrames } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const dev = "95d0c9bc-29d2-48ad-b70b-d0ed5c0b42c3";
const pos = () => rect(page, `[data-device-id="${dev}"]`);
let p = await pos(); log("dev", p);
// Drag device directly in Sheet mode (unselected)
await startFrames(page);
const t0 = Date.now();
await page.mouse.move(p.cx, p.cy); await page.mouse.down();
const stamps = [];
for (let i = 1; i <= 30; i++) { const s = Date.now(); await page.mouse.move(p.cx + i * 3, p.cy + i * 2); stamps.push(Date.now() - s); }
await shot(page, "p9-device-drag");
await page.mouse.up(); await wait(page, 600);
log("device drag frames", { ...(await stopFrames(page)), perMoveMs: stamps.sort((a,b)=>a-b)[15], max: Math.max(...stamps) });
let q = await pos(); log("dev after", q, );
log("st", await state(page));
// does the tag move with it live? check tag positions
// Handles for device
log("handles", await page.evaluate(() => [...document.querySelectorAll("[data-handle],[data-resize-handle]")].filter(e => e.getClientRects().length).map(e => (e.dataset.handle || e.dataset.resizeHandle) + ":" + e.getAttribute("class"))));
await shot(page, "p9-device-selected");
log("props", await page.evaluate(() => document.querySelector("[data-props-body]")?.innerText.replace(/\n+/g, " | ").slice(0, 600)));
// rotate device? try R key with device selected, or Rotate tool
await page.keyboard.press("Control+z"); await wait(page, 400);
log("undo device move", { st: (await state(page)).undo, back: await pos() });
// arrow-key nudge
await page.mouse.click(p.cx, p.cy); await wait(page, 300);
const before = await pos();
await page.keyboard.press("ArrowRight"); await wait(page, 300);
await page.keyboard.press("Shift+ArrowRight"); await wait(page, 300);
log("arrow nudge", { before, after: await pos(), st: await state(page) });
// Delete device
await page.keyboard.press("Delete"); await wait(page, 400);
log("Delete", { st: await state(page), dlg: await page.evaluate(() => document.querySelector(".dialog-backdrop, [role=dialog], [role=alertdialog]")?.innerText.replace(/\n+/g, " | ")) });
await shot(page, "p9-delete-prompt");
await page.keyboard.press("Escape"); await wait(page, 300);
// stacked devices at 371,267: click cycles?
const stackIds = [];
for (let i = 0; i < 3; i++) { await page.mouse.click(371, 267); await wait(page, 250); stackIds.push((await state(page)).selDev[0]?.slice(0, 6)); }
log("click stack x3", stackIds);
await page.keyboard.down("Alt"); await page.mouse.click(371, 267); await page.keyboard.up("Alt"); await wait(page, 250);
log("alt-click stack", (await state(page)).selDev);
log("errors", errors);
await browser.close();
