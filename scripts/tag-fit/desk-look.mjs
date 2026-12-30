import { chromium } from "playwright";
const [job, tab, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--headless", "--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1800, height: 1100 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:5173/?plot=${encodeURIComponent(job)}`);
await page.waitForSelector("[data-sheet-tab]", { timeout: 60000 });
await page.waitForTimeout(1500);
await page.click(`[data-sheet-tab="${tab}"]`);
await page.waitForTimeout(5000);
// Close a docked table if one is open.
const close = page.locator('button[aria-label="Close"], [data-table-close]').last();
if (await close.count()) await close.click().catch(() => {});
await page.waitForTimeout(800);
const vp = await page.locator("[data-viewport]").boundingBox();
const at = { x: vp.x + vp.width * 0.42, y: vp.y + vp.height * 0.38 };
await page.mouse.move(at.x, at.y);
await page.keyboard.down("Control");
for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(60); }
await page.keyboard.up("Control");
await page.waitForTimeout(2500);
await page.screenshot({ path: out });
const size = () => page.evaluate(() => { const r = document.querySelector(".device-label.is-bubble"); return r ? Number(r.dataset.bubblePx) : null; });
const before = await size();
// The Bubbles pick in the Typicals pane.
await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click()).catch(() => {});
await page.waitForTimeout(800);
const pick = page.locator('[data-ty-tag-fit="regular"]');
const found = await pick.count();
let after = null, back = null, undo = null;
if (found) {
  await pick.first().click(); await page.waitForTimeout(1500); after = await size();
  await page.screenshot({ path: out.replace(".png", "-regular.png") });
  await page.keyboard.press("Control+z"); await page.waitForTimeout(1500); undo = await size();
  await page.locator('[data-ty-tag-fit="compact"]').first().click(); await page.waitForTimeout(1200);
  await page.locator('[data-ty-tag-fit="auto"]').first().click(); await page.waitForTimeout(1200); back = await size();
}
console.log(JSON.stringify({ before, found, after, undo, back, errors: errors.slice(0, 3) }));
await browser.close();
