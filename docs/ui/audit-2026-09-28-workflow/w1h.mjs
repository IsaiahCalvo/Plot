// W1 step 6: Notes and Markers. Where do you start, what does each click do?
import { open, shot, log, wait, visibleText, click, clickXY, type, key, tally, t0, secs, buttons } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
const T = t0();
await click(page, '[aria-label="Notes"]'); await wait(page, 500);
await shot(page, "w1h-1-notes-panel");
log("notes panel", await page.evaluate(() => document.querySelector(".left-panel")?.innerText.replace(/\n/g, " | ")));
log("buttons", (await buttons(page)).slice(0, 30));
log("errors", errors);
await browser.close();
