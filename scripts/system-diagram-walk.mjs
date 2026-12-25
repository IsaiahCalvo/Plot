// The system diagram walk (riser decision 9): open a job that has Devices,
// add a system diagram from the Add a Sheet card, look at it, drag a product
// box, reload and check the move saved, then look at it at phone width.
//   node scripts/system-diagram-walk.mjs http://127.0.0.1:5196 "Demo Job/Demo Job.plt" <out dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [baseUrl, job, outDir] = process.argv.slice(2);
if (!baseUrl || !job || !outDir) throw new Error("Usage: node scripts/system-diagram-walk.mjs <base url> <job> <out dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const report = (check, ok, detail = {}) => console.log(JSON.stringify({ check, ok, ...detail }));
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const open = async (page) => {
  await page.goto(`${baseUrl}/?plot=${encodeURIComponent(job)}`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20_000 });
  await page.waitForTimeout(600);
};
const boxAt = (page, text) =>
  page.evaluate((want) => {
    // A Text box's words sit in an HTML layer over the Sheet.
    for (const el of document.querySelectorAll(".shape-text-body")) {
      if (el.textContent?.includes(want)) {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }
    }
    return null;
  }, text);

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => report("page-error", false, { error: error.message }));
await open(page);
await page.locator("[data-add-sheet-menu]:visible").first().click();
await page.waitForSelector("[data-add-sheet-card]");
await page.selectOption("[data-add-kind]", "diagram");
await shot(page, "01-add-card");
report("card-section-c", (await page.inputValue("[data-add-section]")) === "C");
await page.click("[data-add-sheet-card] button[type=submit]");
await page.waitForTimeout(1200);
// Fit the Sheet to the window (Shift+1 in most CAD tools; Plot's fit key may differ).
await page.keyboard.press("Shift+1");
await page.waitForTimeout(600);
await shot(page, "02-diagram-added");
const before = await boxAt(page, "Verkada CD43");
report("box-found", Boolean(before), { before });
report("empty-card-hidden", !(await page.locator("[data-viewport-empty]").isVisible().catch(() => false)));
if (before) {
  await page.mouse.move(before.x, before.y);
  await page.mouse.down();
  await page.mouse.move(before.x + 60, before.y + 40, { steps: 8 });
  await page.mouse.move(before.x + 120, before.y + 80, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  const after = await boxAt(page, "Verkada CD43");
  report("box-moved", after && Math.abs(after.x - before.x) > 50, { after });
  await shot(page, "03-box-dragged");
  await open(page);
  const reloaded = await boxAt(page, "Verkada CD43");
  report("move-saved", reloaded && Math.abs(reloaded.x - before.x) > 50, { reloaded });
}
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
await shot(page, "04-phone");
await browser.close();
