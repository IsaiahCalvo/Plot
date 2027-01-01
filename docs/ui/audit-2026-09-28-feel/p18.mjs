import { openJob, log, wait, state, rect } from "./lib.mjs";
const { browser, page } = await openJob();
const d = () => page.evaluate(() => document.querySelector('[data-shape-id="70b2f688-222e-4b3f-9585-615ec8ecf763"] path')?.getAttribute("d"));
await page.mouse.click(445, 646); await wait(page, 300);
const d0 = await d();
log("sel", (await state(page)).undo);
await page.mouse.click(445, 646); await wait(page, 700);
log("2nd click on middle", { undo: (await state(page)).undo, changed: d0 !== (await d()), d0: d0?.slice(0,60), d1: (await d())?.slice(0, 60) });
// click on selected rectangle-free: select handle endpoint click no move
await page.mouse.click(357, 611); await wait(page, 700);
log("click endpoint", { undo: (await state(page)).undo });
// drag middle of selected line: move or bend?
await page.mouse.move(445, 646); await page.mouse.down(); await page.mouse.move(465, 666, { steps: 5 }); await page.mouse.up(); await wait(page, 500);
log("drag middle of selected line", { undo: (await state(page)).undo, d: (await d())?.slice(0, 80) });
await browser.close();
