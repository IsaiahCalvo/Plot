// Phone walk part 2: Renumber from the right panel and the page picker at phone width.
import { log, wait } from "./probes/lib.mjs";
const { page, browser, errors, shot, PDF3 } = globalThis.phone;
await page.keyboard.press("Escape"); await wait(page, 200);
const buttons = await page.evaluate(() => [...document.querySelectorAll(".phone-bottom button")].map((b) => b.innerText.trim()));
log("phone bar", buttons);
// Renumber: long-press menu on a Device, or Ctrl+A then the context menu.
await page.keyboard.press("Control+a"); await wait(page, 300);
const opened = await page.evaluate(() => { const b = document.querySelector("[data-renumber-start]"); if (b) { b.click(); return true; } return false; });
if (!opened) {
  const mark = await page.evaluate(() => { const e = document.querySelector("[data-device-layer] [data-device-id]"); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.click(mark.x, mark.y, { button: "right" }); await wait(page, 300);
  await page.locator('[data-canvas-item="renumber"]').click().catch(() => {});
}
await wait(page, 400);
await shot("p5-renumber");
log("p5 renumber bar", await page.evaluate(() => { const s = document.querySelector("[data-renumber-stack]"); return s ? { h: Math.round(s.getBoundingClientRect().height), w: Math.round(s.getBoundingClientRect().width), prompt: s.querySelector(".command-prompt")?.textContent } : null; }));
await page.keyboard.press("Escape"); await wait(page, 200);
const input = page.locator("input[type=file][data-underlay-file]").first();
await input.setInputFiles(PDF3); await page.waitForSelector("[data-page-picker] canvas").catch(() => {}); await wait(page, 1500);
await shot("p6-page-picker");
log("p6 picker box", await page.evaluate(() => { const d = document.querySelector("[data-page-picker] .dialog"); if (!d) return null; const r = d.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height) }; }));
await page.locator('[data-page="2"]').tap().catch(() => {}); await wait(page, 2000);
log("p6 toast", await page.evaluate(() => document.querySelector(".toast")?.innerText ?? ""));
log("errors", errors);
await browser.close();
