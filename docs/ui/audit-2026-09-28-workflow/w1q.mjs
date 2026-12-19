// Does a Text box or Callout keep its spaces? (Note text loses them; see w1k.)
import { open, log, wait, shot } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
await page.click('[aria-label="Text box"]'); await wait(page, 200);
await page.mouse.click(760, 380); await wait(page, 200); await page.mouse.click(880, 410); await wait(page, 500);
log("focus", await page.evaluate(() => document.activeElement?.tagName + "." + document.activeElement?.className));
await page.keyboard.type("IDF rack here"); await wait(page, 300);
log("value while typing", await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.value));
await page.keyboard.press("Escape"); await wait(page, 500);
log("text shapes", await page.evaluate(() => [...document.querySelectorAll("[data-shape-id] text, [data-shape-id] foreignObject")].map((e) => e.textContent.trim()).filter(Boolean)));
await shot(page, "w1q-textbox");
log("errors", errors);
await browser.close();
