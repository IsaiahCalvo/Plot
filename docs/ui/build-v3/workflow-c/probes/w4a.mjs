// W4: Layers. Hide Cameras, lock the Underlay, then try to move a Device and a Shape to another Layer.
import { open, shot, log, wait, click, clickXY, drag, type, key, tally, t0, secs, buttons } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
const T = t0();
await click(page, '[aria-label="Layers"]'); await wait(page, 400);
await shot(page, "w4a-1-layers");
log("layers panel", await page.evaluate(() => document.querySelector(".left-panel")?.innerText.replace(/\n/g, " | ")));
log("panel buttons", await page.evaluate(() => [...document.querySelectorAll(".left-panel button")].filter((e) => e.getClientRects().length).map((e) => e.getAttribute("aria-label") || e.innerText.trim()).slice(0, 12)));
// hide Cameras: hover row then click the eye
const row = page.locator('.layer-row[data-layer-id="layer-cameras"]');
await row.hover(); await click(page, '[data-layer-hide="layer-cameras"]'); await wait(page, 400);
log("cameras visible after hide", await page.evaluate(() => [...document.querySelectorAll("[data-device-id]")].filter((e) => e.textContent.trim().startsWith("C-") && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).display !== "none").length));
await page.locator('.layer-row[data-layer-id="layer-underlay"]').hover(); await click(page, '[data-layer-lock="layer-underlay"]'); await wait(page, 400);
await shot(page, "w4a-2-hidden-locked");
// select a card reader and look at the Layer row: can it move?
const cr = await page.evaluate(() => { const e = [...document.querySelectorAll("[data-device-id]")].find((x) => x.textContent.trim() === "CR-1-01"); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + 3 }; });
await clickXY(page, cr.x, cr.y); await wait(page, 400);
log("layer row control", await page.evaluate(() => { const r = [...document.querySelectorAll(".props-panel .p-row, .props-panel [class*=row]")].find((e) => /^Layer/.test(e.innerText)); return r ? { text: r.innerText.replace(/\n/g, " "), controls: [...r.querySelectorAll("select,button,input")].map((c) => c.tagName) } : null; }));
await page.mouse.click(cr.x, cr.y, { button: "right" }); await wait(page, 400);
await shot(page, "w4a-3-context");
log("right-click menu", await page.evaluate(() => [...document.querySelectorAll(".context-menu, [role=menu]")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | "))));
await page.keyboard.press("Escape");
// draw a rectangle (R? use dock) and check its Layer row
log("time", secs(T)); log("tally", tally); log("errors", errors);
await browser.close();
