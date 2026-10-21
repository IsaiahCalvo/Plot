// Open a table at Fit, maybe pinch while it is open, close it: does the sheet come back to Fit?
//   VARIANT=plain|pinch node scripts/zoom/table-zoom.mjs http://localhost:8811/
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const W = Number(process.env.W ?? 2000), H = Number(process.env.H ?? 985);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
page.on("console", (m) => { if (m.text().startsWith("DBG")) console.log(m.text()); });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
const read = () => page.evaluate(() => {
  const paper = document.querySelector("[data-paper]") ?? document.querySelector(".paper");
  const d = document.querySelector("[data-desk]");
  const r = paper?.getBoundingClientRect(); return `${document.querySelector("[data-zoom-readout]")?.textContent?.trim()} paper ${Math.round(r.left)},${Math.round(r.top)} w${Math.round(r.width)} deskH ${d?.clientHeight}`;
});
const pinch = async (dy, n, x, y) => { await page.mouse.move(x, y); for (let i = 0; i < n; i++) { await page.keyboard.down("Control"); await page.mouse.wheel(0, dy); await page.keyboard.up("Control"); await page.waitForTimeout(16); } await page.waitForTimeout(400); };
await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), process.env.TAB ?? "A2");
await page.waitForTimeout(800);
console.log("fit", await read());
await page.locator('[data-rail-window="front-cables"]').first().click();
await page.waitForTimeout(500);
await page.locator("[data-front-cable-table]").first().click();
await page.waitForTimeout(900);
console.log("table open", await read());
const v = process.env.VARIANT ?? "plain";
if (v === "pinch") { await pinch(-4, 5, 900, 200); console.log("small pinch in", await read()); }
if (v === "pinchout") { await pinch(4, 10, 900, 200); console.log("pinch out", await read()); }
await page.locator("[data-close-schedule]").first().click();
await page.waitForTimeout(900);
console.log("table closed", await read());
await page.screenshot({ path: `/tmp/claude-0/table-${v}.png` });
await pinch(4, 20, 400, 600); console.log("pinch out", await read());
await pinch(-4, 20, 400, 600); console.log("pinch in", await read());
await browser.close();
