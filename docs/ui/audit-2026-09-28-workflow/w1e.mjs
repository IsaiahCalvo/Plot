// W1 step 4: calibrate the Drawing Scale off the 120'-0" dimension line.
import { open, shot, log, wait, visibleText, click, clickXY, type, key, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await shot(page, "w1e-0-reopened");
const T = t0();
await click(page, '[aria-label="Calibrate Drawing Scale"] >> visible=true'); await wait(page, 500);
await shot(page, "w1e-1-calibrate-start");
log("hint", await page.evaluate(() => [...document.querySelectorAll(".desk-hint,[data-command-prompt],.command-bar,[data-calibrate-form]")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | "))));
// the 120' dimension ticks (see w1d-placed.png) sit at x 444 and 975, y ~211 at 24%
await clickXY(page, 444, 211); await wait(page, 300);
await clickXY(page, 975, 211); await wait(page, 500);
await shot(page, "w1e-2-two-points");
log("form", await page.evaluate(() => document.querySelector("[data-calibrate-form]")?.innerText.replace(/\n/g, " | ")));
log("focus", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
await type(page, "120'"); await wait(page, 200);
log("preview", await page.evaluate(() => document.querySelector("[data-calibrate-preview]")?.textContent));
await key(page, "Enter"); await wait(page, 800);
await shot(page, "w1e-3-scaled");
log("scale now", await page.evaluate(() => [...document.querySelectorAll(".status-strip, [data-status-scale], .zoom-control")].map((e) => e.innerText.replace(/\n/g, " ")).join(" / ")));
log("tb scale", (await visibleText(page)).match(/Drawing Scale\n[^\n]*/)?.[0]);
log("tally", tally); log("time", secs(T)); log("errors", errors);
await browser.close();
