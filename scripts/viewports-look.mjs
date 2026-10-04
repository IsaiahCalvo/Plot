// Several viewports on one Sheet (docs/ui/viewports/DESIGN.md), on the built site (npm run site:build,
// serve dist-site), the Sample School at a given size. On B01: "Add a view" around the MDF, set it to
// 1/4" in its card, double-click it, drag SW-1-01 inside it and see it move in the main view, Esc,
// undo and redo, reload, then Issue and keep the PDF for pdftoppm.
//   node scripts/viewports-look.mjs <base url> <shots dir> [width height]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, openSheetTab, sheetOf } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, acceptDownloads: true })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
const school = async () => (await jobs(page))[SCHOOL];
const views = async () => sheetOf(await school(), "B1").enlargedPlans ?? [];
const deviceAt = async (name) => {
  const d = (await school()).devices.find((x) => x.name === name);
  return d ? `${d.placement.xIn.toFixed(2)},${d.placement.yIn.toFixed(2)}` : "none";
};

/** Client px for a plan point through the main view's frame (Sheet mode: k = 1). */
async function mainMapper() {
  const r = await page.evaluate(() => {
    const paper = document.querySelector("[data-paper]").getBoundingClientRect();
    const paperW = document.querySelector("[data-paper]").offsetWidth;
    return { l: paper.left, t: paper.top, z: paper.width / paperW };
  });
  // The main view's corner is 0.28 in from the paper's corner.
  return (xIn, yIn) => ({ x: r.l + (0.28 + xIn) * 96 * r.z, y: r.t + (0.28 + yIn) * 96 * r.z });
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "B1");
  await wait(800);
  await shot("1-b01");
  // Add a view: the command line, then a box around SW-1-01 wherever the sample puts it. A fixed box
  // (28.6, 16.6 to 32.2, 19.0) missed it after the 11x17 change, so the drag found only the main view's
  // mark, off screen, and moved nothing (UI audit 4).
  await page.keyboard.press("Control+k");
  await wait(200);
  await page.keyboard.type("viewport");
  await wait(200);
  await page.keyboard.press("Enter");
  await wait(400);
  const at = await mainMapper();
  // The seed the site opens with: nothing is saved before the first edit.
  const seed = await page.evaluate(async () => (await fetch("seed/sample-school.json")).json());
  const sw0 = seed.devices.find((x) => x.name === "SW-1-01").placement;
  const a = at(sw0.xIn - 1.2, sw0.yIn - 0.8);
  const b = at(sw0.xIn + 1.6, sw0.yIn + 1.2);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await wait(900);
  const added = await views();
  say("views after add:", JSON.stringify(added.map((v) => ({ title: v.title, scale: v.paperInPerWorldIn, w: v.widthIn, h: v.heightIn }))));
  await shot("2-view-added");
  // Its card: 1/4" = 1'-0".
  const scale = page.locator("[data-enlarged-scale]").first();
  if (await scale.count()) {
    await scale.selectOption({ label: `1/4" = 1'-0"` });
    await wait(700);
  } else say("no scale select in the card");
  say("after 1/4:", JSON.stringify((await views()).map((v) => ({ scale: v.paperInPerWorldIn, w: v.widthIn, h: v.heightIn }))));
  await shot("3-quarter-inch");
  // Click off the card, then double-click the view to work inside it.
  const paperBox = await page.locator("[data-paper]").boundingBox();
  await page.mouse.click(paperBox.x + 10, paperBox.y + 10);
  await wait(400);
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.dblclick(frame.x + frame.width * 0.15, frame.y + frame.height * 0.85);
  await wait(900);
  const live = await page.evaluate(() => document.querySelector("[data-viewport]")?.getAttribute("data-live-viewport"));
  say("live view:", live, "focus:", await page.locator("[data-desk]").getAttribute("data-focus"));
  await shot("4-inside-view");
  // Drag SW-1-01 inside the view.
  const before = await deviceAt("SW-1-01");
  // The mark that shows inside the view: the one on screen.
  const sw = page.locator("[data-viewport] [data-device-id]").filter({ hasText: "SW-1-01" }).last();
  const swBox = (await sw.count()) ? await sw.boundingBox() : null;
  say("SW-1-01 before:", before, "mark box:", JSON.stringify(swBox));
  if (swBox) {
    const sx = swBox.x + swBox.width / 2;
    const sy = swBox.y + swBox.height / 2;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx - 40, sy + 30, { steps: 10 });
    await page.mouse.up();
    await wait(900);
  }
  say("SW-1-01 after drag:", await deviceAt("SW-1-01"));
  await shot("5-dragged-inside");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.keyboard.press("Escape");
  await wait(800);
  say("focus after Esc:", await page.locator("[data-desk]").getAttribute("data-focus"));
  await shot("6-back-to-sheet");
  await page.keyboard.press("Control+z");
  await wait(800);
  say("after undo:", await deviceAt("SW-1-01"));
  await page.keyboard.press("Control+y");
  await wait(800);
  say("after redo:", await deviceAt("SW-1-01"));
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "B1");
  await wait(1000);
  say("after reload: views", (await views()).length, "SW-1-01", await deviceAt("SW-1-01"));
  await shot("7-reloaded");
  writeFileSync(path.join(outDir, "job.json"), JSON.stringify(await school()));
  say("page scroll:", JSON.stringify(await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }))));
  say("errors:", errors.length ? errors.join(" | ") : "none");
} catch (error) {
  say("FAILED:", error.message);
  await shot("x-failed").catch(() => {});
  say("errors:", errors.join(" | "));
} finally {
  await browser.close();
}
