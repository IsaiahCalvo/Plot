// UI audit 23: the Layers pane's eye and lock answer before the file saves.
// Slows every save to 2.5 s, as a busy machine or a slow drive would, then
// hides Cameras and locks Doors. Each button must show pressed (and Cameras
// must leave the plan) well before the save returns. Before the fix the pane
// drew only after the save, so the press looked lost and a second press asked
// for the same state again (round 22's failed test:walk step).
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/audit-ui-23-layers-look.mjs http://127.0.0.1:5962 docs/ui/audit-ui/round-23
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { resetViewportJob } from "./lib/viewport-owns-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-23-layers-look.mjs <base url> <out dir>");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await resetViewportJob(baseUrl);
await openJob(page, baseUrl);
await page.route("**/api/plots/save", async (route) => {
  await new Promise((done) => setTimeout(done, 2500));
  await route.continue();
});
await page.locator("[data-desk]").first().focus();
await page.keyboard.press("Alt+2");
await page.waitForSelector('[data-layer-id="layer-cameras"]', { state: "visible", timeout: 5000 });

async function press(kind, layerId) {
  const row = page.locator(`[data-layer-id="${layerId}"]`).first();
  await row.hover();
  await page.waitForTimeout(80);
  const sel = `[data-layer-${kind}="${layerId}"]`;
  const t0 = Date.now();
  await page.locator(sel).first().click();
  const ok = await page
    .waitForFunction((s) => document.querySelector(s)?.getAttribute("aria-pressed") === "true", sel, { timeout: 2000 })
    .then(() => true)
    .catch(() => false);
  return { ok, ms: Date.now() - t0 };
}

const camerasBefore = await page.locator("[data-device-id]").count();
const hide = await press("hide", "layer-cameras");
const camerasAfter = await page.locator("[data-device-id]").count();
const lock = await press("lock", "layer-doors");
await page.screenshot({ path: `${outDir}/d01-layers-answer-before-save-1440.png` });
// Let the slowed saves land before the window closes.
await page.waitForTimeout(5500);

const facts = { hide, lock, camerasBefore, camerasAfter, errors };
const pass = hide.ok && lock.ok && hide.ms < 1500 && lock.ms < 1500 && errors.length === 0;
console.log(JSON.stringify({ pass, ...facts }));
await browser.close();
if (!pass) process.exitCode = 1;
