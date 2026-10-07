// UI audit 21: a Text box's Size on the desk. Arms the Text tool (T), shows
// Size on the Next shape panel, draws a box and types in it, then picks it
// and sets 12 pt from the Style section. Checks the desk's type size against
// the PDF's (6.29 pt on 11x17 is 13.72 canvas pt, 18.3 paper px at 96 per inch).
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/audit-ui-21-text-size-look.mjs http://127.0.0.1:5961 docs/ui/audit-ui/round-21
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { resetViewportJob } from "./lib/viewport-owns-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-21-text-size-look.mjs <base url> <out dir>");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await resetViewportJob(baseUrl);
await openJob(page, baseUrl);
await page.locator("[data-desk]").first().focus();
// T opens the command bar on Text box; Enter arms it.
await page.keyboard.press("t");
await page.waitForTimeout(200);
await page.keyboard.press("Enter");
await page.waitForTimeout(400);
const nextSize = await page.locator('select[data-next-paint="size"]').first().evaluate((el) => el.selectedOptions[0]?.textContent ?? null).catch(() => null);
await page.screenshot({ path: `${outDir}/d02-text-tool-size-1440.png` });

// Draw a box on the open paper and type in it.
const desk = await page.locator("[data-desk]").first().boundingBox();
const x = desk.x + desk.width * 0.3;
const y = desk.y + desk.height * 0.55;
await page.mouse.move(x, y);
await page.mouse.down();
await page.mouse.move(x + 220, y + 40, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(200);
await page.keyboard.type("Plan note at its own size");
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
const box = page.locator("[data-text-shape]").last();
const paperPx = (handle) => handle.evaluate((el) => Number.parseFloat(el.style.fontSize || getComputedStyle(el).fontSize));
const drawnPx = await paperPx(box);

// Pick it and set 12 pt from the Style section.
await page.keyboard.press("Escape");
await page.locator("[data-desk]").first().focus();
await box.click({ force: true });
await page.waitForTimeout(300);
const style = page.locator("select[data-text-size]").first();
const pickedSize = await style.evaluate((el) => el.selectedOptions[0]?.textContent ?? null).catch(() => null);
await style.selectOption({ label: "12 pt" }).catch(() => null);
await page.waitForTimeout(400);
const afterPx = await paperPx(page.locator("[data-text-shape]").last());
await page.screenshot({ path: `${outDir}/d03-picked-text-12pt-1440.png` });

const facts = { nextSize, drawnPx, pickedSize, afterPx, errors };
const pass = nextSize === "6.29 pt, plan note" && Math.abs(drawnPx - 18.3) < 0.1 && pickedSize === "6.29 pt, plan note" && Math.abs(afterPx - 34.9) < 0.2 && errors.length === 0;
console.log(JSON.stringify({ pass, ...facts }));
await browser.close();
if (!pass) process.exitCode = 1;
