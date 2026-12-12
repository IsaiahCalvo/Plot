// Landing page: what does Isaiah see first, and how many clicks to a new Project?
import { open, shot, log, wait, buttons, visibleText } from "./lib.mjs";
const { browser, page, errors } = await open();
await wait(page, 1200);
await shot(page, "w0-landing");
log("text", (await visibleText(page)).slice(0, 1200));
log("buttons", await buttons(page));
log("data attrs", await page.evaluate(() => [...new Set([...document.querySelectorAll("*")].flatMap((e) => [...e.attributes].map((a) => a.name).filter((n) => n.startsWith("data-"))))]));
log("errors", errors);
await browser.close();
