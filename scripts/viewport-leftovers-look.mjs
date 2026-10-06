// The viewport leftovers (docs/ui/viewports/DESIGN.md: shaped views, callouts, the key plan as a view,
// the split pane's page picker) on the built site (npm run site:build, serve dist-site), the Sample
// School at a given size. Used the way Isaiah would: add a view, notch it, draw a shape point by point,
// drag a point, try a crossing shape, work inside it, turn the callout on, undo, reload, delete it.
//   node scripts/viewport-leftovers-look.mjs <base url> <shots dir> [width height]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, openSheetTab, sheetOf, toastText } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
const school = async () => (await jobs(page))[SCHOOL];
const views = async () => sheetOf(await school(), "B1").enlargedPlans ?? [];
const status = async () => (await toastText(page).catch(() => "")) || (await page.locator("[data-status], .status-line").first().textContent().catch(() => ""));

/** The Sheet tab, or at phone width (tabs hidden) the same button pressed from script. */
async function openTab(id) {
  if (await page.locator(`[data-sheet-tab="${id}"]`).first().isVisible()) return openSheetTab(page, id);
  await page.evaluate((sheet) => document.querySelector(`[data-sheet-tab="${sheet}"]`)?.click(), id);
  await wait(800);
}

/** Client px for a paper point (paper inches). */
async function paperMapper() {
  const r = await page.evaluate(() => {
    const el = document.querySelector("[data-paper]");
    const box = el.getBoundingClientRect();
    return { l: box.left, t: box.top, z: box.width / el.offsetWidth };
  });
  return (xIn, yIn) => ({ x: r.l + xIn * 96 * r.z, y: r.t + yIn * 96 * r.z });
}

async function command(words) {
  await page.keyboard.press("Control+k");
  await wait(200);
  await page.keyboard.type(words);
  await wait(250);
  await page.keyboard.press("Enter");
  await wait(400);
}

async function addView() {
  await command("viewport");
  const seed = await page.evaluate(async () => (await fetch("seed/sample-school.json")).json());
  const sw = seed.devices.find((x) => x.name === "SW-1-01").placement;
  const at = await paperMapper();
  // The main view's corner is 0.28 in from the paper's corner.
  const a = at(0.28 + sw.xIn - 1.2, 0.28 + sw.yIn - 0.8);
  const b = at(0.28 + sw.xIn + 1.6, 0.28 + sw.yIn + 1.2);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await wait(900);
  // A small view: 1/8" = 1'-0", about 2.7 times the plan.
  await page.locator("[data-enlarged-scale]").first().selectOption({ label: `1/8" = 1'-0"` }).catch((e) => say("no scale pick:", e.message));
  await wait(700);
}

const pickView = async () => {
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.click(frame.x + 12, frame.y + frame.height - 12);
  await wait(500);
};

export async function polygonWalk() {
  await addView();
  let v = (await views())[0];
  say("added:", JSON.stringify({ x: v?.xIn, y: v?.yIn, w: v?.widthIn, h: v?.heightIn }));
  await page.locator("[data-view-shape]").first().selectOption("notch-top-right");
  await wait(700);
  v = (await views())[0];
  say("notched clip points:", v?.clip?.length);
  await shot("p1-notched");
  // Drag the notch's inner corner (point 2) further in.
  const handle = page.locator("[data-view-point='2']").first();
  if (await handle.count()) {
    const hb = await handle.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x - 30, hb.y + 25, { steps: 6 });
    await page.mouse.up();
    await wait(700);
  } else say("no point handles on the picked view");
  say("after point drag:", JSON.stringify((await views())[0]?.clip?.[2]));
  await shot("p2-point-dragged");
  // Draw an L shape point by point.
  v = (await views())[0];
  await page.locator("[data-view-shape]").first().selectOption("draw");
  await wait(400);
  const at = await paperMapper();
  const L = [
    [v.xIn, v.yIn], [v.xIn + v.widthIn * 0.6, v.yIn], [v.xIn + v.widthIn * 0.6, v.yIn + v.heightIn * 0.5],
    [v.xIn + v.widthIn, v.yIn + v.heightIn * 0.5], [v.xIn + v.widthIn, v.yIn + v.heightIn], [v.xIn, v.yIn + v.heightIn],
  ];
  for (const [x, y] of L) {
    const p = at(x, y);
    await page.mouse.click(p.x, p.y);
    await wait(120);
  }
  await shot("p3-drawing");
  await page.keyboard.press("Enter");
  await wait(800);
  say("drawn shape points:", (await views())[0]?.clip?.length);
  await shot("p4-drawn");
  // A crossing shape: a bow tie. It must be refused with words, and the L must stay.
  await pickView();
  await page.locator("[data-view-shape]").first().selectOption("draw");
  await wait(400);
  for (const [x, y] of [[v.xIn, v.yIn], [v.xIn + v.widthIn, v.yIn + v.heightIn], [v.xIn + v.widthIn, v.yIn], [v.xIn, v.yIn + v.heightIn]]) {
    const p = at(x, y);
    await page.mouse.click(p.x, p.y);
    await wait(120);
  }
  await page.keyboard.press("Enter");
  await wait(600);
  say("after bow tie: status", JSON.stringify(await status()), "points", (await views())[0]?.clip?.length);
  await shot("p5-bow-tie-refused");
  // A tiny shape.
  await pickView();
  await page.locator("[data-view-shape]").first().selectOption("draw");
  await wait(400);
  for (const [x, y] of [[v.xIn + 1, v.yIn + 1], [v.xIn + 1.3, v.yIn + 1], [v.xIn + 1.2, v.yIn + 1.3]]) {
    const p = at(x, y);
    await page.keyboard.down("Alt");
    await page.mouse.click(p.x, p.y);
    await page.keyboard.up("Alt");
    await wait(120);
  }
  await page.keyboard.press("Enter");
  await wait(600);
  say("after tiny: status", JSON.stringify(await status()), "points", (await views())[0]?.clip?.length);
  // Esc while drawing changes nothing.
  await pickView();
  await page.locator("[data-view-shape]").first().selectOption("draw");
  await wait(300);
  await page.mouse.click(at(v.xIn, v.yIn).x, at(v.xIn, v.yIn).y);
  await page.keyboard.press("Escape");
  await wait(400);
  say("after Esc: overlay", await page.locator(".view-shape-draw").count(), "points", (await views())[0]?.clip?.length);
  // Work inside the shaped view.
  const paperBox = await page.locator("[data-paper]").boundingBox();
  await page.mouse.click(paperBox.x + 10, paperBox.y + 10);
  await wait(300);
  const in1 = at(v.xIn + v.widthIn * 0.2, v.yIn + v.heightIn * 0.8);
  await page.mouse.dblclick(in1.x, in1.y);
  await wait(3000);
  say("live:", await page.evaluate(() => document.querySelector("[data-viewport]")?.getAttribute("data-live-viewport")), "clip:", await page.evaluate(() => document.querySelector("[data-viewport]")?.style.clipPath?.slice(0, 40)));
  await shot("p6-inside-shaped");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.keyboard.press("Escape");
  await wait(600);
  await page.keyboard.press("Control+z");
  await wait(700);
  say("after undo: points", (await views())[0]?.clip?.length);
  await page.keyboard.press("Control+y");
  await wait(700);
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openTab("B1");
  await wait(1000);
  say("after reload: points", (await views())[0]?.clip?.length);
  await shot("p7-reloaded");
}

export async function calloutWalk() {
  if ((await views()).length === 0) await addView();
  await pickView();
  await page.locator("[data-view-callout]").first().selectOption("box");
  await wait(800);
  say("callout:", (await views())[0]?.callout, "svg on the plan:", await page.locator("[data-view-callouts]").count(), "title bubble:", await page.locator(".view-title-bubble").count());
  await shot("c1-callout-box");
  await pickView();
  await page.locator("[data-view-callout]").first().selectOption("cloud");
  await wait(800);
  await shot("c2-callout-cloud");
  // Pan the view: the callout follows what it shows.
  const before = await page.locator("[data-view-callouts] polyline, [data-view-callouts] polygon, [data-view-callouts] path").first().boundingBox();
  await pickView();
  await page.locator("[data-viewport-pan]").first().click();
  await wait(400);
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  const sx = frame.x + frame.width * 0.15;
  const sy = frame.y + frame.height * 0.85;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + 60, sy - 20, { steps: 8 });
  await page.mouse.up();
  await wait(800);
  const after = await page.locator("[data-view-callouts] polyline, [data-view-callouts] polygon, [data-view-callouts] path").first().boundingBox();
  say("callout moved with the pan:", JSON.stringify(before && { x: Math.round(before.x) }), "->", JSON.stringify(after && { x: Math.round(after.x) }));
  await shot("c3-panned");
  // Work in the main view: the callout zooms with the plan.
  const paperBox = await page.locator("[data-paper]").boundingBox();
  await page.mouse.click(paperBox.x + 10, paperBox.y + 10);
  await wait(300);
  await page.mouse.dblclick(paperBox.x + paperBox.width * 0.5, paperBox.y + paperBox.height * 0.8);
  await wait(900);
  await page.mouse.move(after.x + after.width / 2, after.y + after.height / 2);
  await page.mouse.wheel(0, -400);
  await wait(900);
  await shot("c4-main-zoomed");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.keyboard.press("Escape");
  await wait(600);
  await page.keyboard.press("Control+z");
  await wait(700);
  say("after undo the pan: callout", (await views())[0]?.callout);
  // Delete the view: its callout goes with it.
  await pickView();
  await page.locator("[data-enlarged-delete]").first().click();
  await wait(800);
  say("after delete: views", (await views()).length, "callout svg", await page.locator("[data-view-callouts]").count());
  await shot("c5-deleted");
  await page.keyboard.press("Control+z");
  await wait(800);
  say("after undo delete: views", (await views()).length, "callout svg", await page.locator("[data-view-callouts]").count());
}

/**
 * The key plan as a view, on the dev server (it reads real .plt jobs): a floor cut across B01 and B02
 * from one plan (make it with plot sheet plan --at, see DESIGN.md). LOOK_JOB names it.
 */
export async function keyWalk() {
  for (const id of ["B1", "B2"]) {
    await openTab(id);
    await wait(2500);
    const key = page.locator("[data-viewport-picture='key']");
    const box = (await key.count()) ? await key.boundingBox() : null;
    const painted = await page.evaluate(() => {
      const c = document.querySelector("[data-viewport-picture='key'] canvas, [data-viewport-picture='key'] img");
      return c ? `${c.tagName} ${c.width || c.naturalWidth}px` : "nothing";
    });
    say(id, "key picture:", JSON.stringify(box && { w: Math.round(box.width), h: Math.round(box.height) }), "painted:", painted);
    await shot(`k-${id}`);
    if (box) await page.screenshot({ path: path.join(outDir, `${w}-k-${id}-zoom.png`), clip: { x: box.x - 20, y: box.y - 20, width: box.width + 60, height: box.height + 50 } });
  }
}

try {
  if (process.env.LOOK_JOB) {
    await page.goto(`${base}/?plot=${encodeURIComponent(process.env.LOOK_JOB)}`);
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    await wait(2000);
    await keyWalk();
    say("errors:", errors.length ? errors.join(" | ") : "none");
    await browser.close();
    process.exit(0);
  }
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openTab("B1");
  await wait(800);
  const only = process.env.LOOK_ONLY ?? "all";
  if (only === "all" || only === "polygon") await polygonWalk();
  if (only === "all" || only === "callout") await calloutWalk();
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
