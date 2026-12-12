// W2: Excel round trip. Edit C-1-02 IP in Plot (to force a clash), then Import the estimator's edited .xlsx.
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
await chooser.setFiles(`${S}/patching-edited.xlsx`); await wait(page, 1200);
await shot(page, "w2d-1-import");
log("dialog", await page.evaluate(() => [...document.querySelectorAll("[role=dialog], .dialog, dialog")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | ")).join(" || ")));
log("buttons", await page.evaluate(() => [...document.querySelectorAll("[role=dialog] button, .dialog button, dialog button")].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim())));
// Build: take Excel on the one clash, then see what the import applied and what it held back.
await page.click('[data-clash-choice="take-excel"]'); await wait(page, 200);
await page.click("[data-clash-apply]"); await wait(page, 1000);
await shot(page, "w2d-2-after-apply");
log("toast", await page.evaluate(() => document.querySelector(".toast")?.textContent ?? ""));
log("review", await page.evaluate(() => document.querySelector("[data-import-review]")?.innerText.replace(/\n+/g, " | ") ?? "none"));
const rows = await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((tr) => [...tr.querySelectorAll("td")].slice(1, 5).map((td) => td.textContent).join(" / ")));
log("grid rows", rows);
log("errors", errors);
await browser.close();
