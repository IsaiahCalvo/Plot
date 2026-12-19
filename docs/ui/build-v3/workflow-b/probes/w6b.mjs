// W6b: phone, Maple job with floor 2. Switch to B2, look for a way to find C-2-04 and read note 4.
import { open, shot, log, wait, tally, t0, secs, buttons } from "./lib.mjs";
const { browser, page, errors } = await open(390, 844, { touch: true });
const T = t0();
await page.tap('[data-open-path*="Maple"]'); await page.waitForSelector("[data-viewport]"); await wait(page, 1500); tally.clicks++;
log("landed on", await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId));
await shot(page, "w6b-1-open");
// sheet switcher
await page.tap('button:has-text("Sheets") >> nth=-1'); tally.clicks++; await wait(page, 500);
await shot(page, "w6b-2-sheets");
log("sheets drawer", await page.evaluate(() => document.querySelector(".phone-drawer")?.innerText.replace(/\n/g, " | ")));
// look for any search / find / notes / schedules affordance
log("drawer buttons", await buttons(page));
for (const tab of ["File", "Tools", "Layers"]) {
  await page.tap(`.phone-bottom button:has-text("${tab}")`).catch(() => {}); await wait(page, 400);
  log(tab + " drawer", await page.evaluate(() => document.querySelector(".phone-drawer")?.innerText.replace(/\n/g, " | ").slice(0, 400)));
  await shot(page, `w6b-3-${tab.toLowerCase()}`);
}
log("errors", errors);
await browser.close();
