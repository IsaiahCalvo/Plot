// Scale with no floor plan on the desk: open a job, pick a standard scale from the scale menu, screenshot.
//   node scripts/scale-only-desk.mjs <job url> <out-prefix>
import { chromium } from "playwright";
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(url, { timeout: 120000 });
await page.waitForTimeout(6000);
await page.locator("[data-sheet-tab]").filter({ hasText: "B01" }).first().click();
await page.waitForTimeout(1500);
console.log("before:", await page.locator("[data-scale-word]").first().textContent());
await page.locator("[data-zoom-readout]").first().click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}-menu.png` });
await page.locator('[data-plain-scale="1\\" = 20\'-0\\""]').first().click();
await page.waitForTimeout(1500);
console.log("after:", await page.locator("[data-scale-word]").first().textContent());
console.log("status:", await page.locator(".status, [role=status]").allTextContents().then((t) => t.join(" | ").slice(0, 200)));
await page.screenshot({ path: `${out}-after.png` });
console.log("errors:", errors.join(" / ") || "none");
await browser.close();
