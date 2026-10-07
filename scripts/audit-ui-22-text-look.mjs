// UI audit 22: a plan note on the desk. Arms the Text tool (T), draws a box
// and types in it, then picks it. Checks the words are set regular (400), as
// the PDF sets them, while typing and after, and that the picked box's
// Width and Height read paper inches, not plan feet.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/audit-ui-22-text-look.mjs http://127.0.0.1:5961 docs/ui/audit-ui/round-22
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { resetViewportJob } from "./lib/viewport-owns-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-22-text-look.mjs <base url> <out dir>");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await resetViewportJob(baseUrl);
await openJob(page, baseUrl);
await page.locator("[data-desk]").first().focus();
await page.keyboard.press("t");
await page.waitForTimeout(200);
await page.keyboard.press("Enter");
await page.waitForTimeout(400);
const desk = await page.locator("[data-desk]").first().boundingBox();
const x = desk.x + desk.width * 0.3;
const y = desk.y + desk.height * 0.55;
await page.mouse.move(x, y);
await page.mouse.down();
await page.mouse.move(x + 220, y + 40, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(200);
await page.keyboard.type("Pole cameras mount at 14 ft.");
const typingWeight = await page.locator(".shape-text-edit").first().evaluate((el) => getComputedStyle(el).fontWeight).catch(() => null);
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
const box = page.locator("[data-text-shape]").last();
const weight = await box.evaluate((el) => getComputedStyle(el).fontWeight);
await page.keyboard.press("Escape");
await page.locator("[data-desk]").first().focus();
await box.click({ force: true });
await page.waitForTimeout(300);
const width = await page.locator('[data-pp-edit="shape-w"]').first().inputValue().catch(() => null);
const height = await page.locator('[data-pp-edit="shape-h"]').first().inputValue().catch(() => null);
await page.screenshot({ path: `${outDir}/d06-plan-note-regular-inches-1440.png` });

const facts = { typingWeight, weight, width, height, errors };
const inches = (v) => v !== null && /^\d+(\.\d+)?$/.test(v);
const pass = typingWeight === "400" && weight === "400" && inches(width) && inches(height) && errors.length === 0;
console.log(JSON.stringify({ pass, ...facts }));
await browser.close();
if (!pass) process.exitCode = 1;
