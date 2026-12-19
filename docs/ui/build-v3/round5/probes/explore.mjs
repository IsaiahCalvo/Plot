// Look around: open each job, list sheets, shapes with text, and take a first shot.
import { open, openJob, shot, log, wait } from "./lib.mjs";
const { browser, page, errors } = await open();
await shot(page, "00-home");
await openJob(page, "Woodland");
log("tabs", await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.textContent)));
log("texts", await page.evaluate(() => [...document.querySelectorAll(".shape-text")].map((t) => [t.textContent, t.style.width, t.style.height])));
await shot(page, "00-woodland");
log("errors", errors);
await browser.close();
