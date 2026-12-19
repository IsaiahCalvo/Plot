import { open, shot, log, wait } from "./lib.mjs";
const { browser, page, errors } = await open();
await wait(page, 1500);
await shot(page, "p0-landing");
log("body", (await page.evaluate(() => document.body.innerText)).slice(0, 1500));
log("attrs", await page.evaluate(() => [...new Set([...document.querySelectorAll("*")].flatMap(e => [...e.attributes].map(a => a.name).filter(n => n.startsWith("data-"))))]));
log("errors", errors);
await browser.close();
