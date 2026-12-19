import { openJob, shot, log, wait, state, rect, startFrames, stopFrames } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-id]")].map(e => e.dataset.shapeId));
const b = await ids();
await page.keyboard.press("r"); await page.mouse.click(820, 520); await page.mouse.click(960, 640); await wait(page, 500);
const A = (await ids()).filter(x => !b.includes(x))[0];
// latency: click-to-handles
await page.keyboard.press("Escape"); await wait(page, 300);
const lat = [];
for (let i = 0; i < 5; i++) {
  await page.mouse.click(1000, 800); await wait(page, 200);
  const t = await page.evaluate(async () => { return new Promise((res) => { const t0 = performance.now(); const obs = new MutationObserver(() => { if (document.querySelector(".handle-square")) { obs.disconnect(); requestAnimationFrame(() => res(Math.round(performance.now() - t0))); } }); obs.observe(document.body, { subtree: true, childList: true, attributes: true }); window.__t0 = t0; setTimeout(() => res(-1), 2000); }); }).catch(() => -1);
  lat.push(t);
}
// the above waits without clicking; do real measurement differently
const measure = async (x, y) => { await page.evaluate(() => { window.__lat = null; const t0 = { v: 0 }; document.addEventListener("pointerdown", () => { t0.v = performance.now(); const obs = new MutationObserver(() => { if (document.querySelector(".handle-square")) { obs.disconnect(); requestAnimationFrame(() => (window.__lat = Math.round(performance.now() - t0.v))); } }); obs.observe(document.body, { subtree: true, childList: true, attributes: true }); }, { once: true, capture: true }); }); await page.mouse.click(x, y); await wait(page, 400); return page.evaluate(() => window.__lat); };
const lats = [];
for (let i = 0; i < 5; i++) { await page.keyboard.press("Escape"); await wait(page, 200); lats.push(await measure(821, 580)); }
log("click->handles ms", lats);
// render cost: time full render()
log("DOM nodes", await page.evaluate(() => document.querySelectorAll("*").length));
// rotate via corner zone
await page.mouse.click(821, 580); await wait(page, 300);
const hs = await page.evaluate(() => [...document.querySelectorAll("[data-handle]")].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { h: e.dataset.handle, c: e.getAttribute("class"), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; }));
const rz = hs.find(h => /rotate/.test(h.c) && h.x > 900 && h.y < 560) || hs.find(h => /rotate/.test(h.c));
log("rot zone", rz);
await page.mouse.move(rz.x, rz.y); await wait(page, 100);
log("cursor on rot zone", await page.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [rz.x, rz.y]));
await startFrames(page);
await page.mouse.down(); for (let i = 1; i <= 20; i++) await page.mouse.move(rz.x + i * 2, rz.y + i * 4); 
await shot(page, "p17-rotating");
log("rotate readout", await page.evaluate(() => [...document.querySelectorAll(".pill, .measure-pill, [data-pill], .draw-pill")].filter(e => e.getClientRects().length).map(e => e.textContent)));
await page.mouse.up(); await wait(page, 500);
log("rotate frames", await stopFrames(page));
log("after rotate", { st: await state(page), tr: await page.evaluate((id) => document.querySelector(`[data-shape-id="${id}"] path, [data-shape-id="${id}"] rect, [data-shape-id="${id}"] polygon`)?.getAttribute("d")?.slice(0, 80) || document.querySelector(`[data-shape-id="${id}"]`)?.getAttribute("transform"), A) });
await shot(page, "p17-rotated");
// shift-constrained move
const r0 = await rect(page, `[data-shape-id="${A}"]`);
await page.mouse.move(821, 580); await page.mouse.down(); await page.keyboard.down("Shift"); await page.mouse.move(900, 600, { steps: 10 }); await page.mouse.up(); await page.keyboard.up("Shift"); await wait(page, 400);
const r1 = await rect(page, `[data-shape-id="${A}"]`);
log("shift move delta", { dx: r1.x - r0.x, dy: r1.y - r0.y });
// Line endpoint drag
await page.keyboard.press("Escape");
await page.mouse.click(445, 646); await wait(page, 300);
const lh = await page.evaluate(() => [...document.querySelectorAll("[data-handle]")].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { h: e.dataset.handle, c: e.getAttribute("class"), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; }));
log("line handles", lh);
await shot(page, "p17-line-selected");
log("errors", errors);
await browser.close();
