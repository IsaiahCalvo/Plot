// W1 step 1b: fill Create Project and land on the new desk.
import { open, shot, log, wait, buttons, visibleText, click, type, key, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open();
const T = t0();
await click(page, "[data-empty-create]"); await wait(page, 400);
await type(page, "Maple Ave School"); await key(page, "Tab");
log("project name after folder typed", await page.evaluate(() => [...document.querySelectorAll("input")].map((e) => e.value)));
await type(page, "Maple Ave School"); await key(page, "Enter");
await page.waitForSelector("[data-viewport], [data-desk]", { timeout: 15000 }); await wait(page, 1500);
await shot(page, "w1b-new-desk");
log("text", (await visibleText(page)).slice(0, 1500));
log("buttons", await buttons(page));
log("tally", tally); log("time", secs(T));
log("errors", errors);
await browser.close();
