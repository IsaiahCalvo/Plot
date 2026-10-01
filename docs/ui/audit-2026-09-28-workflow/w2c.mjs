// W2: plan -> row, Door + Patching Schedules, paste an IP block, Excel export and import round trip.
import { open, shot, log, wait, click, clickXY, type, key, tally, t0, secs, S } from "./lib.mjs";
import { readdirSync, statSync } from "node:fs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.click('[aria-label="Schedules"]'); await wait(page, 300);
await page.locator("[data-open-schedule]").first().click(); await wait(page, 800);
// plan -> row: click a camera on the plan that is not under the card
const dev = await page.evaluate(() => { const e = [...document.querySelectorAll("[data-device-id]")].find((x) => x.textContent.trim() === "DC-1-01") || [...document.querySelectorAll("[data-device-id]")].pop(); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + 4, t: e.textContent.trim() }; });
await clickXY(page, dev.x, dev.y); await wait(page, 500);
log("click " + dev.t + " on plan: card still open?", await page.evaluate(() => !!document.querySelector(".sched-card, [data-schedule-card], .jss_worksheet")?.getClientRects().length));
log("highlighted rows", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr.selected, .jss_worksheet tbody tr[class*=sel], .jss_worksheet td.highlight")].map((e) => e.innerText.slice(0, 20))));
await shot(page, "w2c-1-plan-click");
// Door schedule
await page.locator('[data-open-schedule="door"]').click(); await wait(page, 800);
log("door headers", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet thead td")].map((e) => e.innerText.trim()).filter(Boolean)));
log("door tags", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((r) => r.children[1]?.innerText.trim())));
await shot(page, "w2c-2-door");
// Patching schedule: paste an IP block
await page.locator('[data-open-schedule="patching"]').click(); await wait(page, 900);
const heads = await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet thead td")].map((e) => e.innerText.trim()).filter(Boolean));
log("patching headers", heads);
log("patching tags", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((r) => r.children[1]?.innerText.trim())));
const ipCol = heads.indexOf("IP");
const block = Array.from({ length: 10 }, (_, i) => ["SW-IDF120", String(i + 1), `PP1-${i + 1}`, "20", `10.20.1.${101 + i}`, "255.255.255.0", "10.20.1.1"].join("\t")).join("\n");
await page.evaluate((t) => navigator.clipboard.writeText(t), block);
const sw = heads.findIndex((h) => /switch$/i.test(h) || h === "Switch");
const c = await page.evaluate((col) => { const td = document.querySelector(`.jss_worksheet tbody tr:nth-child(1) td:nth-child(${col + 2})`); const b = td.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, sw);
const T = t0();
await clickXY(page, c.x, c.y); await key(page, "Control+v"); await wait(page, 1000);
log("paste 10x7 IP block time", secs(T));
log("toast", await page.evaluate(() => document.querySelector(".toast")?.innerText));
log("IP column after paste", await page.evaluate((col) => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((r) => r.children[col + 1]?.innerText.trim()), ipCol));
await shot(page, "w2c-3-patching-pasted");
log("card box", await page.evaluate(() => { const g = document.querySelector(".jss_worksheet"); const b = g.getBoundingClientRect(); const host = g.closest("[class*=card]"); const hb = host?.getBoundingClientRect(); return { grid: [b.x, b.y, b.width, b.height].map(Math.round), card: hb && [hb.x, hb.y, hb.width, hb.height].map(Math.round), scrollW: g.parentElement.scrollWidth, clientW: g.parentElement.clientWidth }; }));
// Export .xlsx
const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
await click(page, 'button:has-text("Export .xlsx")'); const d = await dl; await wait(page, 800);
log("export download", d ? d.suggestedFilename() : "none (written to job folder?)");
log("toast", await page.evaluate(() => document.querySelector(".toast")?.innerText));
if (d) await d.saveAs(`${S}/patching-export.xlsx`);
log("job folder", readdirSync(`${S}/wf-jobs/Maple Ave School`).map((f) => f + " " + statSync(`${S}/wf-jobs/Maple Ave School/${f}`).mtime.toISOString().slice(11, 19)));
log("errors", errors);
await browser.close();
const { execSync } = await import("node:child_process");
execSync(`rm -rf "${S}/maple-sched" && cp -r "${S}/wf-jobs/Maple Ave School" "${S}/maple-sched"`);
