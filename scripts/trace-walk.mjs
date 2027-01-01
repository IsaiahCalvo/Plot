// Trace walk: on the test site's Sample School site plan (a made-up aerial),
// trace the school's outline, hide the photo for print, hatch the building,
// issue, and try to break it. Serve dist-site first (npm run site:build):
//   python3 -m http.server 8732 --directory dist-site
//   node scripts/trace-walk.mjs http://localhost:8732 <shots dir>
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, onScreen, openSheetTab, sheetOf, toastText, waitForJobs } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/trace-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const failed = [];
const problems = [];
const report = (step, ok, note = "") => {
  if (!ok) failed.push(step);
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const SITE = "B2";

const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text().slice(0, 200)}`));

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1200);
await openSheetTab(page, SITE);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
const traceShown = await onScreen(page, "[data-trace-start]");
report("Trace shows under Underlay", traceShown);
await shot(page, "01-site-plan-trace-panel");

/** Client px for a pixel of the 1200 x 800 aerial, off the picture on screen. */
async function aerialPx() {
  const box = await page.locator("img[data-underlay]").first().boundingBox();
  const k = box.width / 1200;
  return (x, y) => ({ x: box.x + x * k, y: box.y + y * k });
}

// 1. Trace the L-shaped school: a corner off by a few pixels, as a hand is.
await page.click("[data-trace-start]");
await page.waitForTimeout(250);
const hint0 = await page.locator("[data-command-prompt]").first().innerText().catch(() => "");

report("Trace hint asks for the longest side", /longest side/.test(hint0), hint0);
let at = await aerialPx();
const corners = [[143, 141], [537, 143], [540, 436], [356, 440], [359, 597], [141, 599]];
for (const [x, y] of corners) {
  const p = at(x, y);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await page.waitForTimeout(80);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(120);
  if (x === 537) await shot(page, "02-first-side-sets-axis");
}
const first = at(143, 141);
await page.mouse.move(first.x, first.y, { steps: 4 });
await page.mouse.click(first.x, first.y);
await page.waitForTimeout(600);
let all = await waitForJobs(page, (j) => sheetOf(j[SCHOOL], SITE).shapes.some((s) => s.stroke.color === "#000000"));
let sheet = sheetOf(all[SCHOOL], SITE);
const outline = sheet.shapes.find((s) => s.geom.kind === "polyline" && s.geom.closed && s.stroke.color === "#000000");
const squared = outline?.geom.points.every((p, i, ring) => {
  const q = ring[(i + 1) % ring.length];
  return Math.abs(p.xIn - q.xIn) < 1e-6 || Math.abs(p.yIn - q.yIn) < 1e-6;
});
report("trace the outline", Boolean(outline) && outline.geom.points.length === 6, `${outline?.geom.points.length ?? 0} corners · axis ${sheet.viewport.underlay.trace?.axisDeg}° · ${await toastText(page)}`);
report("every side is square", Boolean(squared));
await shot(page, "03-outline-traced");

// 2. Fill it with hatch from the panel (the new outline is picked).
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
const mid = (await aerialPx())(250, 300);
await page.mouse.click(mid.x, mid.y);
await page.waitForTimeout(400);
// The Style section's Fill type list (fill-style-panel.ts): open it, pick the 45° hatch.
const fillType = page.locator("button[data-fs-type]:visible").first();
if (await fillType.count()) {
  await fillType.click();
  await page.waitForTimeout(200);
  await page.locator('.fs-opt[data-value="ANSI31"]').first().click();
}
await page.waitForTimeout(400);
const hatched = (s) => s.fill?.kind === "hatch" || s.geom.fill === "hatch";
all = await waitForJobs(page, (j) => sheetOf(j[SCHOOL], SITE).shapes.some(hatched));
report("hatch the building", sheetOf(all[SCHOOL], SITE).shapes.some(hatched), await toastText(page));
await shot(page, "04-hatched");

// 3. Hide the photo for print.
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.click("[data-trace-print=hide]");
await page.waitForTimeout(400);
all = await waitForJobs(page, (j) => sheetOf(j[SCHOOL], SITE).viewport.underlay.trace?.hideOnPrint === true);
sheet = sheetOf(all[SCHOOL], SITE);
report("hide photo when printing", sheet.viewport.underlay.trace?.hideOnPrint === true, await toastText(page));
await shot(page, "05-photo-hidden-for-print");
writeFileSync(path.join(outDir, "traced-job.json"), JSON.stringify(all[SCHOOL]));

// 4. Break it: a zero-length side (double click on one spot) and Esc mid-trace.
await page.click("[data-trace-start]");
await page.waitForTimeout(200);
at = await aerialPx();
const spot = at(800, 600);
await page.mouse.click(spot.x, spot.y);
await page.mouse.click(spot.x, spot.y);
await page.waitForTimeout(400);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
const after = sheetOf((await jobs(page))[SCHOOL], SITE).shapes.length;
report("a zero-length side draws nothing", after === sheet.shapes.length, `${after} Shapes`);

// 5. Clear the axis, reload, and it stays cleared; the outline stays.
await page.click("[data-trace-axis-clear]").catch(() => {});
await page.waitForTimeout(400);
await page.reload();
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1000);
sheet = sheetOf((await jobs(page))[SCHOOL], SITE);
report("reload keeps the outline, the axis is cleared", sheet.viewport.underlay.trace?.axisDeg === undefined && sheet.shapes.some(hatched));

// 6. Issue: the preview shows.
await openSheetTab(page, SITE);
await page.click('[data-head-menu="share"]');
await page.click("#print-set");
await page.waitForTimeout(500);
await page.click("[data-print-confirm]");
const preview = await page.waitForSelector("[data-demo-preview] canvas", { timeout: 120000 }).then(() => true).catch(() => false);
await page.waitForTimeout(1500);
report("issue PDF", preview, await toastText(page));
await shot(page, "06-issue-preview");

// 7. Map background on the test site: no local app, so it says so plainly.
if (await onScreen(page, "[data-demo-close]")) await page.click("[data-demo-close]");
await page.keyboard.press("Escape");
await page.click('[data-flyout="g-insert"]');
await page.waitForTimeout(200);
await page.click('[data-dock-group="g-insert"] .dock-menu [data-map-open]');
await page.fill("[data-map-place]", "40.8856, -74.0526");
await page.click("[data-map-go]");
await page.waitForFunction(() => !document.querySelector("[data-map-error]")?.hidden, null, { timeout: 30000 }).catch(() => {});
const siteSays = await page.locator("[data-map-error]").innerText().catch(() => "");
report("test site says maps need the app", /need the Plot app on your computer/.test(siteSays), siteSays);
await shot(page, "08-site-no-maps");
await page.click("button.secondary[data-map-cancel]");

// 8. Phone width: the Trace section still fits.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(600);
await shot(page, "07-phone-width");

report("no page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
await browser.close();
process.exit(failed.length ? 1 : 0);
