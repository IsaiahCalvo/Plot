// W5: Stencil and Libraries search and placement.
import { open, shot, log, wait, click, clickXY, drag, type, key, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
if (!(await page.locator('[data-left-pane="stencil"]:not([hidden])').count())) await page.click('[aria-label="Stencil"]'); await wait(page, 300);
// Stencil search: words Isaiah would type
for (const q of ["cam", "camera", "PTZ", "dome", "reader", "rex", "contact", "c", "wap", "access point", "speaker"]) {
  await page.locator("input[type=search]:visible").first().fill(q); await wait(page, 150);
  log(`stencil "${q}"`, await page.evaluate(() => [...document.querySelectorAll(".tile[data-block-id]")].filter((e) => e.getClientRects().length).map((e) => e.innerText.split("\n")[0]).join(", ") || document.querySelector("[data-stencil-none]:not([hidden])")?.textContent));
}
await page.locator("input[type=search]:visible").first().fill("");
// Keyboard: can you arrow/Enter from the search box to arm a Block?
await page.locator("input[type=search]:visible").first().fill("motion"); await page.keyboard.press("Enter"); await wait(page, 300);
log("Enter in stencil search", await page.evaluate(() => ({ focus: document.activeElement?.className, toast: document.querySelector(".toast")?.innerText })));
await page.locator("input[type=search]:visible").first().fill("");
// Libraries tab
await page.click('text=Libraries'); await wait(page, 700);
await shot(page, "w5a-1-libraries");
log("libraries panel", (await page.evaluate(() => document.querySelector(".left-panel")?.innerText.replace(/\n/g, " | "))).slice(0, 700));
for (const q of ["door", "desk", "toilet", "stair", "chair", "rack", "camera"]) {
  await page.locator("input[data-library-search]").fill(q); await wait(page, 400);
  log(`library "${q}"`, await page.evaluate(() => { const t = [...document.querySelectorAll(".left-panel [data-symbol-id], .left-panel .lib-tile, .left-panel [data-library-item]")].filter((e) => e.getClientRects().length); return t.length + ": " + t.slice(0, 6).map((e) => (e.getAttribute("aria-label") || e.innerText).replace(/\n/g, " ").slice(0, 30)).join(", "); }));
}
await shot(page, "w5a-2-library-search");
log("errors", errors);
await browser.close();
