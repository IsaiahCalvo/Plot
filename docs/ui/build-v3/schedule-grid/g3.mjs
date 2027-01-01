import { openJob, openSchedule, log, wait, cell } from "./lib.mjs";

// Esc after type-to-overwrite must put the old value back.
const { browser, page, errors } = await openJob();
await openSchedule(page, "camera");
const d0 = () => page.evaluate(() => document.querySelector('[data-schedule-grid] td[data-x="3"][data-y="0"]')?.textContent);
await cell(page, 3, 0).click();
await page.keyboard.type("Lobby");
await page.keyboard.press("Enter");
await wait(page, 500);
log("after commit", await d0());
await cell(page, 3, 0).click();
await page.evaluate(() => {
  window.__log = [];
  document.addEventListener("focusin", (e) => window.__log.push("in " + e.target.tagName + "." + e.target.className + " " + new Error().stack.split("\n").slice(2, 6).join("|")), true);
  document.addEventListener("focusout", (e) => window.__log.push("out " + e.target.tagName), true);
});
await page.keyboard.type("zzz");
log("focus log", await page.evaluate(() => window.__log));
await wait(page, 100);
log("editing", await page.evaluate(() => ({ a: document.activeElement?.tagName + "." + document.activeElement?.className, v: document.activeElement?.value })));
await page.keyboard.press("Escape");
await wait(page, 400);
log("after Esc", await d0());
await page.keyboard.press("ArrowDown");
await page.keyboard.press("ArrowUp");
await page.keyboard.press("F2");
await wait(page, 100);
log("F2 value", await page.evaluate(() => document.activeElement?.value));
await page.keyboard.press("Escape");
await wait(page, 300);
log("after F2 Esc", await d0());
log("errors", errors);
await browser.close();
