import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page } = await openJob();
const vp = await rect(page, "[data-viewport]");
const ul = () => rect(page, "[data-underlay]");
await page.mouse.dblclick(vp.x + 900, vp.y + 600); await wait(page, 400);
log("u0", { u: await ul(), undo: (await state(page)).undo });
await page.mouse.move(850, 480); await page.mouse.down(); await page.mouse.move(950, 560, { steps: 8 });
await shot(page, "p16-vp-drag-empty-mid");
await page.mouse.up(); await wait(page, 500);
log("after drag", { u: await ul(), st: await state(page) });
await shot(page, "p16-vp-drag-empty-after");
for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -40); await wait(page, 30); }
await wait(page, 500);
log("after wheel", { u: await ul(), undo: (await state(page)).undo });
await page.keyboard.press("ArrowLeft"); await wait(page, 400);
log("after arrow", { u: await ul(), undo: (await state(page)).undo });
await browser.close();
