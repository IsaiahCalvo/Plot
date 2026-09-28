// W2: Excel round trip without the new row: does the clash dialog come up, and what does it cost?
import { open, shot, log, wait, click, clickXY, type, key, tally, t0, secs, S } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.click('[aria-label="Schedules"]'); await wait(page, 300);
await page.locator('[data-open-schedule="patching"]').click(); await wait(page, 900);
const heads = await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet thead td")].map((e) => e.innerText.trim()).filter(Boolean));
const ip = heads.indexOf("IP");
await page.evaluate((col) => { const td = document.querySelector(`.jss_worksheet tbody tr:nth-child(3) td:nth-child(${col + 2})`); td.scrollIntoView({ inline: "center" }); }, ip);
const c = await page.evaluate((col) => { const td = document.querySelector(`.jss_worksheet tbody tr:nth-child(3) td:nth-child(${col + 2})`); const b = td.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, ip);
await page.mouse.click(c.x, c.y); await page.keyboard.type("10.20.1.199"); await page.keyboard.press("Enter"); await wait(page, 600);
const T = t0(); tally.clicks = 0;
const [chooser] = await Promise.all([page.waitForEvent("filechooser"), click(page, 'button:has-text("Import .xlsx")')]);
await chooser.setFiles(`${S}/patching-edited2.xlsx`); await wait(page, 1200);
await shot(page, "w2e-1-import-clash");
log("dialog", await page.evaluate(() => [...document.querySelectorAll("[role=dialog], .dialog, dialog")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | ")).join(" || ")));
log("buttons", await page.evaluate(() => [...document.querySelectorAll("[role=dialog] button, .dialog button, dialog button")].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim())));
log("errors", errors);
await browser.close();
