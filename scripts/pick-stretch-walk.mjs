// The pick box stretches freely, as Survey's does (useSVGInteraction group
// resize): a corner pulls each way by its own amount, Shift keeps the
// proportions, a side grip stretches one way, and the live label says W% x H%.
//   node scripts/pick-stretch-walk.mjs <base url> <jobs root> <shots dir>
// <jobs root> is a throwaway folder the dev server also serves (PLOT_JOBS_ROOT).
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { readJob, sheetOf, toScreen, waitForJob } from "./lib/match-lines-kit.mjs";

const [base, jobsRoot, outDir] = process.argv.slice(2);
if (!base || !jobsRoot || !outDir || /OneDrive|Plot-jobs/.test(jobsRoot)) {
  throw new Error("Usage: node scripts/pick-stretch-walk.mjs <base url> <throwaway jobs root> <shots dir>");
}
mkdirSync(outDir, { recursive: true });
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
execFileSync(process.execPath, [path.join(repo, "scripts/handles-look-job.ts"), jobsRoot], { encoding: "utf8" });
const file = path.join(jobsRoot, "Handles", "Handles.plt");

let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const near = (a, b, d) => Math.abs(a - b) <= d;
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const group = "[data-handle-group]";
const grip = (id) => page.locator(`[data-handle="${id}"]${group}:not(.kit-pad)`).first().boundingBox();
const frame = () => page.locator("[data-selection-box] .kit-frame").first().boundingBox();

async function drag(from, to, opts = {}) {
  for (const key of opts.keys ?? []) await page.keyboard.down(key);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 12;
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(from.x + (to.x - from.x) * (i / steps), from.y + (to.y - from.y) * (i / steps));
    if (i === steps - 1 && opts.during) await opts.during();
  }
  await page.mouse.up();
  for (const key of opts.keys ?? []) await page.keyboard.up(key);
  await wait(500);
}
const sizeOf = (j, id) => {
  const s = sheetOf(j, "B1").shapes.find((x) => x.id === id);
  const pts = s.geom.points ?? [s.geom.a, s.geom.b];
  const xs = pts.map((p) => p.xIn);
  const ys = pts.map((p) => p.yIn);
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};

try {
  await page.goto(`${base}/?plot=Handles/Handles.plt`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-open-sheet="B1"]')?.click());
  await page.waitForSelector("[data-shape-layer] [data-shape-id]", { timeout: 60000 });
  await wait(1200);
  const job0 = readJob(file);
  const RECT = sheetOf(job0, "B1").shapes.find((s) => s.geom.kind === "rectangle").id;
  const CIRCLE = sheetOf(job0, "B1").shapes.find((s) => s.geom.kind === "circle").id;
  for (let i = 0; i < 30; i += 1) {
    const a = await toScreen(page, 6.5, 4.5);
    const b = await toScreen(page, 7.5, 4.5);
    if (b.x - a.x >= 40) break;
    await page.mouse.move(a.x, a.y);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -120);
    await page.keyboard.up("Control");
    await wait(120);
  }
  if (!(await page.locator(`[data-desk][data-focus="viewport"]`).count())) {
    const bare = await toScreen(page, 12, 9);
    await page.mouse.dblclick(bare.x, bare.y);
    await wait(600);
  }
  const rg = sheetOf(job0, "B1").shapes.find((s) => s.id === RECT).geom;
  const ring = rg.points ?? [rg.a, { xIn: rg.b.xIn, yIn: rg.a.yIn }];
  const pick = async () => {
    const edge = await toScreen(page, (ring[0].xIn + ring[1].xIn) / 2, (ring[0].yIn + ring[1].yIn) / 2);
    await page.mouse.click(edge.x, edge.y);
    await wait(250);
    const c = sheetOf(readJob(file), "B1").shapes.find((s) => s.id === CIRCLE).geom;
    const at = await toScreen(page, c.cx, c.cy - c.r);
    await page.keyboard.down("Shift");
    await page.mouse.click(at.x, at.y);
    await page.keyboard.up("Shift");
    await wait(400);
  };
  await pick();
  const box0 = await frame();
  check(Boolean(box0) && Boolean(await grip("br")), "two picked show the pick box with corner grips");
  const rect0 = sizeOf(readJob(file), RECT);
  const r0 = sheetOf(readJob(file), "B1").shapes.find((s) => s.id === CIRCLE).geom.r;
  await page.screenshot({ path: path.join(outDir, "01-picked.png") });

  // 1. A corner pulled right only: the pick widens, its height stays.
  const br = center(await grip("br"));
  let label = "";
  let liveBox = null;
  await drag(br, { x: br.x + box0.width * 0.5, y: br.y }, {
    during: async () => {
      label = (await page.locator(".draft-pill text").first().textContent().catch(() => "")) ?? "";
      liveBox = await frame();
      await page.screenshot({ path: path.join(outDir, "02-stretching.png") });
    },
  });
  const job1 = await waitForJob(file, (j) => Math.abs(sizeOf(j, RECT).w - rect0.w) > 0.05);
  const rect1 = sizeOf(job1, RECT);
  check(near(rect1.w / rect0.w, 1.5, 0.08) && near(rect1.h, rect0.h, 0.02), `a corner pulled sideways widens the pick and keeps its height (w x${(rect1.w / rect0.w).toFixed(2)}, h x${(rect1.h / rect0.h).toFixed(2)})`);
  check(/×/.test(label), `the live label reads both ways (“${label.trim()}”)`);
  console.log("live", JSON.stringify(box0), JSON.stringify(liveBox)); check(liveBox && liveBox.width / box0.width > 1.3 && liveBox.height / box0.height < liveBox.width / box0.width - 0.15, "the box stretches live with the pointer, not evenly (a circle in it keeps its mean size)");
  const r1 = sheetOf(job1, "B1").shapes.find((s) => s.id === CIRCLE).geom;
  check(r1.kind === "circle", `the circle stays a circle (r ${r0.toFixed(2)} -> ${r1.r.toFixed(2)})`);
  await page.screenshot({ path: path.join(outDir, "03-stretched.png") });

  // 2. Undo, then a side grip pulled down at a slant: only the height changes.
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => near(sizeOf(j, RECT).w, rect0.w, 0.01));
  await wait(400);
  if (!(await grip("mb"))) await pick();
  const mb = center(await grip("mb"));
  const boxNow = await frame();
  await drag(mb, { x: mb.x + 120, y: mb.y + boxNow.height * 0.5 });
  const job2 = await waitForJob(file, (j) => Math.abs(sizeOf(j, RECT).h - rect0.h) > 0.05);
  const rect2 = sizeOf(job2, RECT);
  check(near(rect2.w, rect0.w, 0.02) && rect2.h > rect0.h * 1.2, `the bottom grip stretches down only (w x${(rect2.w / rect0.w).toFixed(2)}, h x${(rect2.h / rect0.h).toFixed(2)})`);

  // 3. Undo, Shift on a corner pulled sideways: the pick grows evenly.
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => near(sizeOf(j, RECT).h, rect0.h, 0.01));
  await wait(400);
  if (!(await grip("br"))) await pick();
  const br3 = center(await grip("br"));
  const box3 = await frame();
  await drag(br3, { x: br3.x + box3.width * 0.5, y: br3.y }, { keys: ["Shift"] });
  const job3 = await waitForJob(file, (j) => Math.abs(sizeOf(j, RECT).w - rect0.w) > 0.05);
  const rect3 = sizeOf(job3, RECT);
  check(near(rect3.w / rect0.w, rect3.h / rect0.h, 0.03) && rect3.w > rect0.w * 1.3, `Shift keeps the proportions (w x${(rect3.w / rect0.w).toFixed(2)}, h x${(rect3.h / rect0.h).toFixed(2)})`);
  check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
} finally {
  await browser.close();
}
console.log(failures ? `${failures} failed` : "all ok");
process.exit(failures ? 1 : 0);
