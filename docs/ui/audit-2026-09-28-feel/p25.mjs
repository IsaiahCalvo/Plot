import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-id]")].map(e => e.dataset.shapeId));
// hover highlight
const strokeOf = () => page.evaluate(() => { const g = document.querySelector('[data-shape-id="70b2f688-222e-4b3f-9585-615ec8ecf763"]'); return [...g.querySelectorAll("path,line")].map(p => getComputedStyle(p).stroke + "/" + getComputedStyle(p).strokeWidth).join(" ; "); });
await page.mouse.move(700, 180); await wait(page, 100); const s0 = await strokeOf();
await page.mouse.move(400, 628); await wait(page, 150); const s1 = await strokeOf();
log("hover line", { s0, s1, cursor: await page.evaluate(() => getComputedStyle(document.elementFromPoint(400, 628)).cursor) });
await page.mouse.move(665, 302); await wait(page, 150);
log("hover device cursor", await page.evaluate(() => getComputedStyle(document.elementFromPoint(665, 302)).cursor));
// polyline with dblclick to finish
const b = await ids();
await page.click('[data-desk-tool="polyline"]', { force: true }).catch(async () => { await page.keyboard.press("Control+k"); await page.keyboard.type("polyline"); await page.keyboard.press("Enter"); });
await wait(page, 200); log("tool", (await state(page)).tool);
await page.mouse.click(800, 150); await wait(page, 100); await page.mouse.click(900, 170); await wait(page, 100); await page.mouse.click(950, 240); await wait(page, 100);
await page.mouse.dblclick(1000, 230); await wait(page, 500);
log("polyline dblclick finish", { st: await state(page), n: (await ids()).filter(x => !b.includes(x)).length, bar: await page.evaluate(() => document.querySelector("[data-dock-slot]")?.innerText.replace(/\n+/g, " | ")) });
await shot(page, "p25-polyline");
await page.keyboard.press("Enter"); await wait(page, 500);
log("then Enter", { st: await state(page), n: (await ids()).filter(x => !b.includes(x)).length });
// Shift+Z zoom to selection
await page.keyboard.press("Escape");
await page.mouse.click(665, 302); await wait(page, 200);
const z0 = await page.evaluate(() => document.querySelector("[data-zoom-value]")?.textContent);
await page.keyboard.press("Shift+Z"); await wait(page, 400);
log("Shift+Z", { z0, z1: await page.evaluate(() => document.querySelector("[data-zoom-value]")?.textContent) });
await page.keyboard.press("Control+0"); await wait(page, 300);
// Ctrl+K list arrow nav
await page.keyboard.press("Control+k"); await page.keyboard.type("r"); await wait(page, 200);
const hl = () => page.evaluate(() => [...document.querySelectorAll("[data-dock-slot] [aria-selected=true], [data-dock-slot] .is-active")].map(e => e.innerText.replace(/\n/g, " ")).join(","));
log("cl r", { list: await page.evaluate(() => document.querySelector("[data-dock-slot]")?.innerText.replace(/\n+/g, " | ").slice(0, 200)), hl: await hl() });
await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await wait(page, 100);
log("after 2x ArrowDown", await hl());
await page.keyboard.press("Enter"); await wait(page, 300);
log("enter", (await state(page)).tool);
await page.keyboard.press("Escape"); await wait(page, 200); await page.keyboard.press("Escape");
// Ctrl+K then Escape: focus returns to desk?
await page.keyboard.press("Control+k"); await page.keyboard.press("Escape"); await wait(page, 200);
log("ctrl+k esc focus", await page.evaluate(() => document.activeElement?.className));
log("errors", errors);
await browser.close();
