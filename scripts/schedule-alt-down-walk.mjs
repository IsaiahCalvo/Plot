// Excel's Alt+Down on a schedule cell with a pick list: the list opens on the cell's value; Ctrl+A picks every cell.
//   node scripts/schedule-alt-down-walk.mjs [camera|termination]  (site served on :8811)
import { chromium } from "playwright";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto("http://localhost:8811/index.html?reset"); await page.waitForSelector(".app.has-project"); await page.waitForTimeout(1500);
await openSchedule(page, process.argv[2] ?? "camera");
const heads = await page.$$eval("[data-schedule-grid] thead td", (t) => t.map((x) => x.textContent.trim()));
console.log(heads.join(" | "));
const col = heads.findIndex((h) => /^type|typical|position/i.test(h)) - 1;
console.log("col", col);
const cell = page.locator(`[data-schedule-grid] tbody td[data-x="${col}"][data-y="1"]`);
await cell.click(); await page.waitForTimeout(200);
await page.keyboard.press("Alt+ArrowDown"); await page.waitForTimeout(400); await page.screenshot({ path: "/tmp/alt.png" }); console.log("header:", await page.locator(".jdropdown-header").first().inputValue().catch(() => "?"));
console.log("alt+down open:", await page.locator("[data-schedule-grid] .jdropdown-container:visible, [data-schedule-grid] .jdropdown-focus").count(), await page.evaluate(() => document.activeElement?.className));
await page.keyboard.press("Escape"); await page.waitForTimeout(200);
await cell.click(); await page.waitForTimeout(200);
await page.keyboard.press("Control+a"); await page.waitForTimeout(300);
console.log("ctrl+a picked:", await page.locator("[data-schedule-grid] tbody td.highlight").count(), "of", await page.locator("[data-schedule-grid] tbody td[data-x]").count());
await page.screenshot({ path: "/tmp/xl.png" });
await browser.close();
