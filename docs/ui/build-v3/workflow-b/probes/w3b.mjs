// W3b: after the duplicate, what came along in the Schedules (descriptions, IPs), and how do you swap the Underlay?
import { open, shot, log, wait, click, clickXY, type, key, tally, t0, secs, buttons } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.click('[aria-label="Schedules"]'); await wait(page, 300);
await page.locator('[data-open-schedule="patching"]').click(); await wait(page, 900);
log("patching rows", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((r) => [...r.children].slice(1, 12).map((c) => c.innerText.trim()).filter((x, i) => [0, 7].includes(i)).join(" "))));
await page.locator('[data-open-schedule="camera"]').click(); await wait(page, 700);
log("camera rows", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((r) => [...r.children].slice(1).map((c) => c.innerText.trim()).join(" | "))));
await shot(page, "w3b-1-camera-after-dup");
await page.click(".sc-close, [aria-label='Close'], [data-close-schedule]").catch(() => {});
// Underlay swap: right-click the underlay / look for Replace
log("underlay-ish buttons", (await buttons(page)).filter((b) => /underlay|floor plan|replace|page/i.test(b)));
log("errors", errors);
await browser.close();
