// W1 step 6: place a Notes frame, write 4 notes, point Markers at notes 1 and 4.
import { open, shot, log, wait, visibleText, click, clickXY, type, key, tally, t0, secs, buttons } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
const T = t0();
await click(page, '[aria-label="Notes"]'); await wait(page, 400);
await click(page, 'button:has-text("Place Notes frame")'); await wait(page, 500);
await shot(page, "w1i-1-after-place-btn");
log("hint", await page.evaluate(() => document.querySelector(".toast, .desk-hint, [data-command-prompt], .command-bar")?.innerText));
// frame may need a click on paper: try clicking empty paper bottom-left
await clickXY(page, 330, 640); await wait(page, 600);
await shot(page, "w1i-2-frame");
log("panel", await page.evaluate(() => document.querySelector(".left-panel")?.innerText.replace(/\n/g, " | ")));
log("focus", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 160)));
log("buttons", (await buttons(page)).filter((b) => /note|marker|add/i.test(b)));
log("errors", errors);
await browser.close();
