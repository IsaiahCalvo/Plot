// Bughunt 6 probe: the left panel's width through keys, reload, pane swaps
// and the phone drawer. node scripts/bughunt-6-panel.mjs <base> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openStencil } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1200);
await openStencil(page);

const state = () =>
  page.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const host = r("[data-left-panel-host]");
    const tabs = r(".sheet-tabs");
    const vp = r("[data-canvas], .canvas, [data-sheet-canvas]");
    return {
      panel: host ? Math.round(host.width) : null,
      tabsLeft: tabs ? Math.round(tabs.left) : null,
      canvasLeft: vp ? Math.round(vp.left) : null,
      focus: document.activeElement?.getAttribute("data-left-resize") !== null ? "handle" : document.activeElement?.tagName,
      now: document.querySelector("[data-left-resize]")?.getAttribute("aria-valuenow"),
    };
  });

console.log("start", JSON.stringify(await state()));
await page.locator("[data-left-resize]").first().focus();
for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
console.log("5x right", JSON.stringify(await state()));
await page.keyboard.press("End");
console.log("End", JSON.stringify(await state()));
await page.keyboard.press("Home");
console.log("Home", JSON.stringify(await state()));
for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
console.log("40x right", JSON.stringify(await state()));
await page.screenshot({ path: path.join(outDir, "panel-528.png") });

// Swap panes through the rail.
for (const pane of ["layers", "closets", "typicals", "stencil"]) {
  const btn = page.locator(`[data-left-panel="${pane}"]`).first();
  if (!(await btn.count())) { console.log("no pane", pane); continue; }
  await btn.click();
  await page.waitForTimeout(250);
  console.log("pane", pane, JSON.stringify(await state()));
}
await page.screenshot({ path: path.join(outDir, "panel-528-stencil.png") });
await page.reload();
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1000);
console.log("reload (closed?)", JSON.stringify(await state()));
await openStencil(page);
await page.waitForTimeout(300);
console.log("reload open", JSON.stringify(await state()));
await page.screenshot({ path: path.join(outDir, "panel-after-reload.png") });

for (const w of [1280, 1024, 800]) {
  await page.setViewportSize({ width: w, height: 800 });
  await page.waitForTimeout(500);
  const s = await state();
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log("width", w, JSON.stringify(s), "sideways", sw);
  await page.screenshot({ path: path.join(outDir, `panel-wide-at-${w}.png`) });
}
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(600);
await openStencil(page);
await page.waitForTimeout(400);
console.log("phone", JSON.stringify(await state()), "sideways", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await page.screenshot({ path: path.join(outDir, "phone-blocks-wide-saved.png") });
console.log("errors", errors);
await browser.close();
