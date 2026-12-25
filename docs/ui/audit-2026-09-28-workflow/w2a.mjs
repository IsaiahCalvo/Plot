// W2 step 1: open the Schedules. What is there, how many clicks to a Camera Schedule?
import { open, shot, log, wait, click, tally, t0, secs, buttons } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
const T = t0();
await click(page, '[aria-label="Schedules"]'); await wait(page, 500);
await shot(page, "w2a-1-schedules-panel");
log("panel", await page.evaluate(() => document.querySelector(".left-panel")?.innerText.replace(/\n/g, " | ")));
const first = page.locator("[data-open-schedule]").first();
log("schedule entries", await page.evaluate(() => [...document.querySelectorAll("[data-open-schedule]")].map((e) => e.dataset.openSchedule + ": " + e.innerText.replace(/\n/g, " "))));
tally.clicks++; await first.click(); await wait(page, 800);
await shot(page, "w2a-2-camera-schedule");
log("card", await page.evaluate(() => { const c = document.querySelector("[data-schedule-card], .sc-card, .schedule-card"); return c ? { cls: c.className, text: c.innerText.replace(/\n/g, " | ").slice(0, 900), r: c.getBoundingClientRect().toJSON() } : null; }));
log("buttons", (await buttons(page)).slice(0, 60));
log("time", secs(T)); log("tally", tally); log("errors", errors);
await browser.close();
