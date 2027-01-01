// W1 step 8: Issue the PDF. Where does it go, how long does it take, what is it called?
import { open, shot, log, wait, click, tally, t0, secs, S } from "./lib.mjs";
import { writeFileSync, readdirSync } from "node:fs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
const T = t0();
await click(page, 'button:has-text("Issue")'); await wait(page, 400);
const dl = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
await click(page, 'button:has-text("Issue PDF")');
const d = await dl;
log("download", d ? d.suggestedFilename() : "none");
if (d) { await d.saveAs(`${S}/issued.pdf`); }
log("issue time", secs(T));
await wait(page, 800);
await shot(page, "w1n-issued");
log("toast", await page.evaluate(() => document.querySelector(".toast")?.innerText));
log("job folder", readdirSync(`${S}/wf-jobs/Maple Ave School`));
log("errors", errors);
await browser.close();
