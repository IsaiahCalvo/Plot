// W1 step 2: open the new Project, Add Sheet, see what it asks.
import { open, shot, log, wait, buttons, visibleText, click, type, key, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 1500);
const T = t0();
await click(page, 'button:has-text("Add Sheet") >> nth=-1'); await wait(page, 800);
await shot(page, "w1c-add-sheet");
log("text", (await visibleText(page)).slice(0, 1800));
log("inputs", await page.evaluate(() => [...document.querySelectorAll("input,select,textarea")].filter((e) => e.getClientRects().length).map((e) => `${e.tagName}[${e.type}] val=${e.value} label=${e.labels?.[0]?.innerText || e.getAttribute("aria-label")}`)));
log("time", secs(T)); log("errors", errors);
await browser.close();
