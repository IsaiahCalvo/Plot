// W6: phone on site. Open the Woodland Park job, find C-2-04, read note 4, make one correction.
import { open, shot, log, wait, tally, t0, secs, buttons, visibleText } from "./lib.mjs";
const { browser, page, errors } = await open(390, 844, { touch: true });
const T = t0();
await wait(page, 800);
await shot(page, "w6a-0-landing");
tally.clicks++; await page.tap('[data-open-path*="Woodland"]'); await page.waitForSelector("[data-viewport]"); await wait(page, 1500);
log("open time", secs(T));
await shot(page, "w6a-1-opened");
log("visible buttons", await buttons(page));
log("sheet", await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId));
log("all tags", await page.evaluate(() => [...document.querySelectorAll("[data-device-id]")].map((e) => e.textContent.trim()).filter(Boolean).join(" ")));
log("sheets", await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab], [data-open-sheet], .sheet-tab")].map((e) => e.innerText.trim()).join(" | ")));
log("errors", errors);
await browser.close();
