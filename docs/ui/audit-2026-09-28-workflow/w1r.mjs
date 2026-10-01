// Reopen an existing Project: where does it land?
import { open, shot, log, wait, buttons, visibleText } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await shot(page, "w1r-reopen");
log("text", (await visibleText(page)).slice(0, 500));
await browser.close();
