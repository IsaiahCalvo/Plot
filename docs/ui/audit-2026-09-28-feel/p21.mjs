import { openJob, log, wait, state, startFrames, stopFrames } from "./lib.mjs";
const { browser, page } = await openJob();
const cam = () => page.evaluate(() => { const d = document.querySelector("[data-desk]"); return { z: document.querySelector("[data-zoom-value]")?.textContent, sl: d.scrollLeft, st: d.scrollTop }; });
log("c0", await cam());
await page.mouse.move(600, 400);
await startFrames(page);
for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 30); await wait(page, 16); }
await wait(page, 200); log("trackpad 2-finger scroll down (deltaY)", { c: await cam(), f: await stopFrames(page) });
for (let i = 0; i < 10; i++) { await page.mouse.wheel(30, 0); await wait(page, 16); }
await wait(page, 200); log("deltaX", await cam());
// pinch: ctrl+wheel
await page.keyboard.down("Control");
await startFrames(page);
for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -8); await wait(page, 16); }
await page.keyboard.up("Control");
await wait(page, 200); log("ctrl+wheel pinch-in", { c: await cam(), f: await stopFrames(page) });
// mouse wheel notch 100
await page.mouse.wheel(0, -100); await wait(page, 300); log("wheel notch -100", await cam());
// space-drag pan
await page.keyboard.down("Space"); await page.mouse.down(); await page.mouse.move(500, 300, { steps: 6 }); await page.mouse.up(); await page.keyboard.up("Space"); await wait(page, 200);
log("space-drag", { c: await cam(), st: await state(page) });
// middle-drag
await page.mouse.move(600, 400); await page.mouse.down({ button: "middle" }); await page.mouse.move(650, 450, { steps: 6 }); await page.mouse.up({ button: "middle" }); await wait(page, 200);
log("middle-drag", await cam());
await page.keyboard.press("Shift+1"); await wait(page, 300); log("Shift+1", await cam());
await page.keyboard.press("Control+0"); await wait(page, 300); log("Ctrl+0", await cam());
await browser.close();
