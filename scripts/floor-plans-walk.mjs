// The floor-plan walk: the K-12 corridor job (`scripts/floor-plans-job.ts`)
// used the way Isaiah would. Zoom to a classroom door, read the bubbles, drag
// one away (it keeps a leader), undo, drag again, put it back from the menu,
// refresh, then look at a phone. Point it at a dev server whose
// PLOT_JOBS_ROOT is a fresh temp folder (never a real jobs folder):
//   node scripts/floor-plans-walk.mjs http://127.0.0.1:5877 docs/ui/build-v4/floor-plans
// Prints one JSON line per check; screenshots are walk-<name>.png.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/floor-plans-walk.mjs <base url> <out dir>");

const results = [];
const report = (check, ok, detail = {}) => {
  const line = { check, ok, ...detail };
  results.push(line);
  console.log(JSON.stringify(line));
};

async function reset() {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  for (const job of ["floor-plans-job.ts", "round7-job.ts"]) {
    execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(import.meta.dirname, job), jobsRoot], { stdio: "ignore" });
  }
}

async function open(page, job = "Floor Plans") {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.click(`[data-open-path*="${job}"]`);
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(600);
}

const mark = (name) => `.device-mark[aria-label^="${name},"]`;
const center = async (page, selector) => {
  const box = await page.locator(selector).first().boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2, box } : null;
};
const tagAt = (page, name) => page.evaluate((n) => {
  const id = document.querySelector(`.device-mark[aria-label^="${n},"]`)?.getAttribute("data-device-id");
  return id ? window.__plotDocument?.()?.devices.find((d) => d.id === id)?.tagAt ?? null : null;
}, name);

async function zoomTo(page, name, steps) {
  const at = await center(page, mark(name));
  await page.mouse.move(at.x, at.y);
  await page.keyboard.down("Control");
  for (let i = 0; i < steps; i += 1) {
    await page.mouse.wheel(0, -200);
    await page.waitForTimeout(50);
  }
  await page.keyboard.up("Control");
  await page.waitForTimeout(500);
}

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
await reset();
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("pageerror", (error) => report("page-error", false, { error: error.message }));
  await open(page);
  await page.screenshot({ path: path.join(outDir, "walk-fit-1440.png") });
  await zoomTo(page, "CR-1-03", 5);
  await page.screenshot({ path: path.join(outDir, "walk-door-1440.png") });
  const label = `${mark("CR-1-03")} .device-label`;
  const before = await center(page, label);
  report("bubble-shows", Boolean(before && before.box.width > 20), { px: before?.box.width });
  const glyphBefore = await center(page, mark("CR-1-03"));
  await page.mouse.move(before.x, before.y);
  await page.mouse.down();
  await page.mouse.move(before.x + 60, before.y + 30, { steps: 6 });
  await page.mouse.move(before.x + 120, before.y + 70, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const after = await center(page, label);
  const glyphAfter = await center(page, mark("CR-1-03"));
  report("tag-moved", Math.abs(after.x - before.x - 120) < 4 && Math.abs(after.y - before.y - 70) < 4, { dx: after.x - before.x, dy: after.y - before.y });
  report("device-stayed", Math.abs(glyphAfter.x - glyphBefore.x) < 1 && Math.abs(glyphAfter.y - glyphBefore.y) < 1);
  const leader = await page.locator(`${mark("CR-1-03")} .device-leader`).count();
  report("leader-drawn", leader === 1);
  await page.screenshot({ path: path.join(outDir, "walk-tag-dragged-1440.png") });
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(400);
  const undone = await center(page, label);
  report("undo-puts-it-back", Math.abs(undone.x - before.x) < 2 && Math.abs(undone.y - before.y) < 2);
  await page.keyboard.press("Control+Shift+z");
  await page.waitForTimeout(400);
  const redone = await center(page, label);
  report("redo-moves-it-again", Math.abs(redone.x - after.x) < 2);
  // Esc mid-drag leaves the tag where it was.
  await page.mouse.move(redone.x, redone.y);
  await page.mouse.down();
  await page.mouse.move(redone.x - 200, redone.y, { steps: 6 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.waitForTimeout(300);
  const escaped = await center(page, label);
  report("esc-cancels-drag", Math.abs(escaped.x - redone.x) < 2);
  // A plain click on a bubble picks its Device.
  await page.mouse.click(redone.x, redone.y);
  await page.waitForTimeout(300);
  report("click-picks-device", await page.locator(`${mark("CR-1-03")}.is-selected`).count() === 1);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(800);
  const kept = await page.evaluate(() => [...document.querySelectorAll(".device-mark[data-tag-side='out']")].length);
  report("refresh-keeps-leaders", kept > 0, { leaders: kept });
  await zoomTo(page, "CR-1-03", 5);
  const r = await center(page, label);
  await page.mouse.click(r.x, r.y, { button: "right" });
  await page.waitForTimeout(300);
  // The Block's own rows sit in the Block submenu (KAL-793).
  await page.hover('[data-canvas-sub="block"]').catch(() => {});
  await page.waitForTimeout(300);
  const back = page.getByRole("menuitem", { name: "Put tag back" });
  report("menu-offers-put-back", (await back.count()) === 1);
  if (await back.count()) await back.click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, "walk-tag-back-1440.png") });
  await context.close();
}
{
  // The demo office: a scaled PDF plan drawn at 1/4" placed at 3/16" (a rescaled
  // Underlay). Turn the view cones on from a camera's panel and turn the camera.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("pageerror", (error) => report("cones-page-error", false, { error: error.message }));
  await open(page, "Round Seven");
  const cam = await center(page, mark("C-1-01"));
  await page.mouse.click(cam.x, cam.y);
  await page.waitForTimeout(300);
  const show = page.locator("[data-cone-show]");
  report("cone-button-offered", (await show.count()) === 1);
  if (await show.count()) await show.click();
  await page.waitForTimeout(500);
  const cones = await page.locator("path.view-cone").count();
  report("cones-drawn", cones > 0, { cones });
  await zoomTo(page, "C-1-01", 2);
  await page.screenshot({ path: path.join(outDir, "walk-cones-1440.png") });
  const coneBefore = await page.locator("path.view-cone.is-picked").getAttribute("d").catch(() => null);
  const handle = page.locator("[data-cone-handle]").first();
  if (await handle.count()) {
    const h = await handle.boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x - 80, h.y + 60, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: path.join(outDir, "walk-cone-turned-1440.png") });
  const coneAfter = await page.locator("path.view-cone.is-picked").getAttribute("d").catch(() => null);
  report("cone-turned", Boolean(coneBefore && coneAfter && coneBefore !== coneAfter));
  await context.close();
}
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on("pageerror", (error) => report("phone-page-error", false, { error: error.message }));
  await open(page);
  await page.screenshot({ path: path.join(outDir, "walk-phone-390.png") });
  report("phone-opens", true);
  await context.close();
}
await browser.close();
const failed = results.filter((line) => !line.ok);
console.log(JSON.stringify({ done: true, failed: failed.length }));
process.exit(failed.length ? 1 : 0);
