// UI audit 20: the color popover, swatch rows and opacity (docs/ui/audit-ui/ROUND-20.md), on the built
// site (npm run site:build, serve dist-site). With AFTER=1 it also checks the new picker:
// radiogroup swatches with arrow keys, sliders, hex and opacity fields, opacity on the desk.
//   node scripts/audit-ui-20-color-look.mjs <base url> <shots dir> <prefix> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { armTool, enterPlan, pickNewestShape, selectTool } from "./lib/control-sweep-draw.mjs";
import { shapesNow } from "./lib/fill-style-walk.mjs";

const [base, outDir, prefix = "x", w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/audit-ui-20-color-look.mjs <base url> <shots dir> <prefix> [width height]");
const after = process.env.AFTER === "1";
const narrow = Number(w) < 700;
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name, clip) => page.screenshot({ path: path.join(outDir, `${prefix}-${name}-${w}.png`), ...(clip ? { clip } : {}) });
const popClip = async () => {
  const box = await page.locator(".fs-color-pop").boundingBox();
  return box ? { x: Math.max(0, box.x - 12), y: Math.max(0, box.y - 12), width: box.width + 24, height: box.height + 24 } : undefined;
};
const rail = ".region-right-rail";

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const c = await enterPlan(page);
  if (narrow) await page.keyboard.press("r");
  else await armTool(page, "rectangle");
  await wait(400);
  if (!narrow) {
    const row = await page.locator(`${rail} .paint-swatches`).first().boundingBox().catch(() => null);
    if (row) await shot("d10-next-shape-swatches", { x: row.x - 120, y: row.y - 40, width: row.width + 160, height: row.height + 80 });
  }
  await page.mouse.click(c.x - 420, c.y - 260);
  await page.mouse.click(c.x - 260, c.y - 160);
  await wait(400);
  await selectTool(page);
  await pickNewestShape(page);
  const rect = (await shapesNow(page)).at(-1).id;
  await page.locator(`${rail} [data-fs-swatch="fill"]`).first().click();
  await page.waitForSelector(".fs-color-pop");
  await wait(300);
  await shot("d11-fill-popover", await popClip());
  if (after) await (await import("./audit-ui-20-color-checks.mjs")).default({ page, check, shot, wait, popClip, rect, rail, narrow });
  await page.keyboard.press("Escape");
  if (!narrow) {
    await page.locator('.rail-btn[aria-label="Layers"]').first().click();
    await wait(500);
    await page.locator("[data-layer-color]").first().click();
    await wait(400);
    const menu = await page.locator(".layer-swatches").first().boundingBox();
    if (menu) await shot("d12-layer-swatches", { x: menu.x - 16, y: menu.y - 40, width: menu.width + 32, height: menu.height + 60 });
    await page.keyboard.press("Escape");
  }
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(wide <= 0, `no sideways scroll (${wide} px)`);
} catch (error) {
  check(false, `the walk stopped: ${error.message.split("\n")[0]}`);
  await shot("dx-stopped").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "every check passed");
process.exitCode = failures ? 1 : 0;
