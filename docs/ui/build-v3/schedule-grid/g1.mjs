import { openJob, openSchedule, shot, log, wait, grid, cell } from "./lib.mjs";

// First look: open each Schedule, dump the engine's DOM shape.
const { browser, page, errors } = await openJob();
for (const kind of ["camera", "door", "patching"]) {
  await openSchedule(page, kind);
  log(kind, (await grid(page)).rows.slice(0, 3));
  await shot(page, `g1-${kind}`);
}
await cell(page, 1, 0).click();
await wait(page, 200);
log("after click", await grid(page));
log("dom", await page.evaluate(() => document.querySelector("[data-schedule-grid]")?.outerHTML.slice(0, 1500)));
log("errors", errors);
await browser.close();
