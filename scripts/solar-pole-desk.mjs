// Solar camera poles on the desk: open a job from the dev server's jobs root and screenshot one Sheet tab.
//   node scripts/solar-pole-desk.mjs <job url> <out.png> <tab words>
import { chromium } from "playwright";
const [url, out, tabId] = process.argv.slice(2);
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(url, { timeout: 120000 });
await page.waitForTimeout(6000);
const tabs = await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab") + ":" + e.textContent.trim()));
console.log(tabs.join(" | "));
const el = page.locator(`[data-sheet-tab]`).filter({ hasText: tabId }).first();
await el.click({ timeout: 4000 }).catch(() => el.evaluate((n) => n.click()));
await page.waitForTimeout(3000);
await page.screenshot({ path: out });
console.log("errors:", errors.join(" / ") || "none");
await browser.close();
