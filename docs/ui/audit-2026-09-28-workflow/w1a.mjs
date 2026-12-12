// W1 step 1: New Project from nothing. What does the create flow ask?
import { open, shot, log, wait, buttons, visibleText, click, type, key, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open();
const T = t0();
await click(page, "[data-empty-create]"); await wait(page, 600);
await shot(page, "w1a-new-dialog");
log("text", (await visibleText(page)).slice(0, 1500));
log("buttons", await buttons(page));
log("inputs", await page.evaluate(() => [...document.querySelectorAll("input,select,textarea")].filter((e) => e.getClientRects().length).map((e) => `${e.tagName}[${e.type}] name=${e.name} ph=${e.placeholder} val=${e.value} label=${e.labels?.[0]?.innerText || e.getAttribute("aria-label")}`)));
log("focused", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200)));
log("errors", errors); log("time", secs(T));
await browser.close();
