// Scale perf walk: 500 Devices and 60 Sheets (Big Hospital), plus the Demo's PDF plan.
// Needs a dev server on PLOT_BASE whose jobs root holds scripts/perf/make-scale-jobs.ts output.
// PLOT_PRISTINE and PLOT_JOBS_ROOT reset the jobs root before each case.
// Usage: node scripts/perf/scale-walk.mjs [label] [out.json]
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import * as P from "./perf-lib.mjs";

const label = process.argv[2] ?? "run";
const out = process.argv[3];
const BIG = "Big Hospital/Big Hospital.plt";
const DEMO = "Demo Office/Demo Office.plt";
const results = {};
const trace = process.env.TRACE;

function reset() {
  const src = process.env.PLOT_PRISTINE;
  const dst = process.env.PLOT_JOBS_ROOT;
  if (src && dst) execSync(`rm -rf "${dst}" && cp -r "${src}" "${dst}"`);
}

async function traced(page, name, fn) {
  if (trace !== name) return fn();
  const browser = page.context().browser();
  await browser.startTracing(page, { path: `${process.env.TRACE_DIR ?? "."}/${name}.json`, screenshots: false });
  const r = await fn();
  await browser.stopTracing();
  return r;
}

async function deviceAt(page, n) {
  return page.evaluate((n) => {
    const all = [...document.querySelectorAll("[data-device-id]")].filter((e) => e.getClientRects().length);
    const e = all[n];
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, count: all.length };
  }, n);
}

async function desk() {
  reset();
  const { browser, page, errors } = await P.launch();
  results.openBig = await P.openPlot(page, BIG, 2500);
  const box = await page.locator("[data-viewport]").boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await P.start(page);
  await traced(page, "zoom", async () => {
    await page.keyboard.down("Control");
    for (let i = 0; i < 20; i++) {
      await page.mouse.wheel(0, i < 10 ? -60 : 60);
      await page.waitForTimeout(16);
    }
    await page.keyboard.up("Control");
  });
  await page.waitForTimeout(400);
  results.bigZoom = await P.stop(page);
  await page.keyboard.press("Shift+1");
  await page.waitForTimeout(600);
  results.selectAll = await P.keyToFrame(page, "Control+a");
  await page.waitForTimeout(300);
  const dev = await deviceAt(page, 40);
  results.visibleDevices = dev?.count;
  if (dev) {
    await P.start(page);
    const release = await traced(page, "drag", () => P.drag(page, dev, { x: dev.x + 90, y: dev.y + 50 }, 30));
    await page.waitForTimeout(600);
    results.dragAll = await P.stop(page);
    results.dragRelease = release;
  }
  await page.waitForTimeout(300);
  results.undo = await traced(page, "undo", () => P.keyToFrame(page, "Control+z"));
  await page.waitForTimeout(300);
  results.redo = await P.keyToFrame(page, "Control+Shift+z");
  await page.waitForTimeout(300);
  results.errors = errors.slice(0, 5);
  await browser.close();
}

async function demoPdf() {
  reset();
  const { browser, page } = await P.launch();
  await P.openPlot(page, DEMO, 2500);
  const box = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await P.start(page);
  await traced(page, "pdfzoom", async () => {
    await page.keyboard.down("Control");
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, i < 20 ? -60 : 60);
      await page.waitForTimeout(16);
    }
    await page.keyboard.up("Control");
  });
  await page.waitForTimeout(600);
  results.demoPdfZoom = await P.stop(page);
  await browser.close();
}

async function phone() {
  reset();
  const { browser, ctx, page } = await P.launch({ touch: true });
  await P.openPlot(page, BIG, 2500);
  const c = await ctx.newCDPSession(page);
  const box = await page.locator("[data-viewport]").boundingBox();
  await P.start(page);
  await traced(page, "pinch", async () => {
    await P.pinch(c, box.x + box.width / 2, box.y + box.height / 2, 80, 240, 16);
    await page.waitForTimeout(200);
    await P.pinch(c, box.x + box.width / 2, box.y + box.height / 2, 240, 80, 16);
  });
  await page.waitForTimeout(500);
  results.phonePinch = await P.stop(page);
  await browser.close();
}

// The machine is shared and paints in software: each case runs RUNS times
// and the table keeps the median of every number.
const RUNS = Number(process.env.RUNS ?? 3);
const runs = [];
for (let i = 0; i < RUNS; i++) {
  for (const key of Object.keys(results)) delete results[key];
  await desk();
  await demoPdf();
  await phone();
  runs.push(structuredClone(results));
}
const median = (values) => {
  const sorted = values.filter((v) => typeof v === "number").sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};
const merged = {};
for (const key of Object.keys(runs[0])) {
  const first = runs[0][key];
  if (first && typeof first === "object" && !Array.isArray(first)) {
    merged[key] = Object.fromEntries(Object.keys(first).map((k) => [k, median(runs.map((r) => r[key]?.[k]))]));
  } else if (typeof first === "number") {
    merged[key] = median(runs.map((r) => r[key]));
  } else {
    merged[key] = first;
  }
}
Object.assign(results, merged, { runs: RUNS });
const row = { label, at: new Date().toISOString(), ...results };
console.log(JSON.stringify(row, null, 1));
if (out) writeFileSync(out, JSON.stringify(row, null, 1));
