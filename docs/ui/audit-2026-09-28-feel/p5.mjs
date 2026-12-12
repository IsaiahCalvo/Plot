import { openJob, shot, log, wait, state, rect, startFrames, stopFrames } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-id]")].map(e => e.dataset.shapeId));
const draw = async (key, pts) => { const b = await ids(); await page.keyboard.press(key); await wait(page, 150); for (const [x, y] of pts) { await page.mouse.click(x, y); await wait(page, 120); } await wait(page, 400); return (await ids()).filter(x => !b.includes(x))[0]; };
const A = await draw("r", [[820, 520], [960, 640]]);
const B = await draw("c", [[400, 150], [440, 150]]);
await page.keyboard.press("Escape"); await wait(page);
log("drew", { A, B, st: await state(page) });
// click selected body without moving -> phantom?
const ra = await rect(page, `[data-shape-id="${A}"]`);
await page.mouse.click(ra.x + 1, ra.cy); await wait(page, 300);
log("select A", await state(page));
await page.mouse.click(ra.x + 1, ra.cy); await wait(page, 600);
log("click A again (no move)", await state(page));
// 2px jitter click
await page.mouse.move(ra.x + 1, ra.cy); await page.mouse.down(); await page.mouse.move(ra.x + 2, ra.cy + 1); await page.mouse.up(); await wait(page, 600);
log("1px jitter click", await state(page));
// shift-click B
const rb = await rect(page, `[data-shape-id="${B}"]`); log("B", rb);
await page.keyboard.down("Shift"); await page.mouse.click(rb.x + 1, rb.cy); await page.keyboard.up("Shift"); await wait(page, 300);
log("shift-click B", await state(page));
await shot(page, "p5-multi");
// shift-click B again -> toggle off?
await page.keyboard.down("Shift"); await page.mouse.click(rb.x + 1, rb.cy); await page.keyboard.up("Shift"); await wait(page, 300);
log("shift-click B again", await state(page));
// ctrl-click
await page.keyboard.down("Control"); await page.mouse.click(rb.x + 1, rb.cy); await page.keyboard.up("Control"); await wait(page, 300);
log("ctrl-click B", await state(page));
// click empty deselect (paper outside viewport in sheet mode)
await page.mouse.click(1000, 800); await wait(page, 300);
log("click empty desk", await state(page));
await page.mouse.click(ra.x + 1, ra.cy); await wait(page, 300);
await page.mouse.click(700, 180); await wait(page, 300);
log("click empty inside viewport", await state(page));
// window select L->R around A
await page.mouse.move(800, 500); await page.mouse.down(); await page.mouse.move(900, 600, { steps: 5 }); await page.mouse.move(990, 670, { steps: 5 });
await shot(page, "p5-window");
log("window mid", await page.evaluate(() => { const m = document.querySelector(".marquee, [data-marquee], .select-window, .select-box"); return m ? { cls: m.getAttribute("class"), border: getComputedStyle(m).borderStyle || m.getAttribute("stroke-dasharray") } : [...document.querySelectorAll("[data-pick-overlay] *")].map(e => e.tagName + ":" + (e.getAttribute("class") || "") + ":" + e.getAttribute("stroke-dasharray")).slice(0, 5); }));
await page.mouse.up(); await wait(page, 300);
log("window L->R", await state(page));
await page.keyboard.press("Escape"); await wait(page, 200);
// crossing R->L touching A only partially
await page.mouse.move(900, 700); await page.mouse.down(); await page.mouse.move(870, 650, { steps: 5 }); await page.mouse.move(850, 600, { steps: 5 });
await shot(page, "p5-crossing");
log("cross mid", await page.evaluate(() => [...document.querySelectorAll("[data-pick-overlay] *")].map(e => e.tagName + ":" + (e.getAttribute("class") || "") + ":" + e.getAttribute("stroke-dasharray")).slice(0, 5)));
await page.mouse.up(); await wait(page, 300);
log("crossing R->L", await state(page));
// marquee in Sheet mode starting on underlay: does it pan instead?
// Ctrl+A
await page.keyboard.press("Control+a"); await wait(page, 300);
log("ctrl+a", await state(page));
await shot(page, "p5-ctrl-a");
await page.keyboard.press("Escape"); await wait(page, 200);
log("esc", await state(page));
log("errors", errors);
await browser.close();
