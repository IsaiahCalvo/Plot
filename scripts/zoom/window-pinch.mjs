// With a rail window open, does a pinch on the desk still zoom? And what eats the wheel?
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 2000, height: 985 } })).newPage();
page.on("console", (m) => { if (m.text().startsWith("DBG")) console.log(m.text()); });
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
const read = () => page.evaluate(() => document.querySelector("[data-zoom-readout]")?.textContent?.trim());
const pinch = async (dy, n, x, y) => { await page.mouse.move(x, y); for (let i = 0; i < n; i++) { await page.keyboard.down("Control"); await page.mouse.wheel(0, dy); await page.keyboard.up("Control"); await page.waitForTimeout(16); } await page.waitForTimeout(400); };
await page.evaluate(() => {
  window.addEventListener("wheel", (e) => { if (e.ctrlKey) console.log("DBG wheel target", (e.target.closest?.("[class]")?.className ?? "").toString().slice(0, 80), "prevented", e.defaultPrevented); }, { capture: false });
});
await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), "A2");
await page.waitForTimeout(800);
await pinch(-4, 3, 400, 600); console.log("no window", await read());
await page.locator('[data-rail-window="front-cables"]').first().click();
await page.waitForTimeout(500);
await pinch(-4, 3, 400, 600); console.log("window open", await read());
await browser.close();
