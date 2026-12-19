// Drags traced frame by frame: where the pointer is against where the thing is.
// The numbers behind "does it follow the hand" (drag audit, 2026-11-09).
//   node scripts/feel/drag-trace.mjs <base url> <throwaway jobs root>
// The dev server must serve the same jobs root (PLOT_JOBS_ROOT). The job is
// written by scripts/feel/feel-job.ts. For a hands-on look, scripts/feel/repl.mjs.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";

const [base, jobsRoot] = process.argv.slice(2);
if (!base || !jobsRoot || /OneDrive|Plot-jobs/.test(jobsRoot)) throw new Error("Usage: node scripts/feel/drag-trace.mjs <base url> <throwaway jobs root>");
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const wallId = execFileSync(process.execPath, [path.join(repo, "scripts/feel/feel-job.ts"), jobsRoot], { encoding: "utf8" }).trim().split(" ").at(-1);

let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const raf = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const rect = (sel) =>
  page.evaluate((sel) => {
    const e = document.querySelector(sel);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }, sel);
const at = (r, pt) => (pt === "tl" ? { x: r.x, y: r.y } : pt === "br" ? { x: r.x + r.w, y: r.y + r.h } : pt === "bl" ? { x: r.x, y: r.y + r.h } : pt === "tr" ? { x: r.x + r.w, y: r.y } : { x: r.cx, y: r.cy });

/** Drag a to b in `steps` moves; each row is the pointer's travel and the probed point's travel. */
async function trace({ a, b, steps = 12, probe, pt = "c" }) {
  await page.mouse.move(a.x, a.y);
  await raf();
  const p0 = at(await rect(probe), pt);
  await page.mouse.down();
  const rows = [];
  for (let i = 1; i <= steps; i += 1) {
    const x = a.x + ((b.x - a.x) * i) / steps;
    const y = a.y + ((b.y - a.y) * i) / steps;
    await page.mouse.move(x, y);
    await raf();
    const p = at(await rect(probe), pt);
    rows.push({ ptr: [x - a.x, y - a.y], obj: [p.x - p0.x, p.y - p0.y] });
  }
  await page.mouse.up();
  await page.waitForTimeout(250);
  const off = rows.map((r) => Math.hypot(r.obj[0] - r.ptr[0], r.obj[1] - r.ptr[1]));
  const hops = rows.map((r, i) => Math.hypot(r.obj[0] - (rows[i - 1]?.obj[0] ?? 0), r.obj[1] - (rows[i - 1]?.obj[1] ?? 0)));
  return { rows, held: off.filter((d) => d > 0.3).length, worst: Math.max(...off), last: off.at(-1), biggestHop: Math.max(...hops) };
}

try {
  await page.goto(`${base}/?plot=Feel/Feel.plt`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-open-sheet="B1"]')?.click());
  await page.waitForSelector("[data-shape-layer] [data-shape-id]", { timeout: 60000 });
  await page.waitForTimeout(800);

  // On the paper: the placed schedule.
  const T = "[data-sheet-table]";
  let t0 = await rect(T);
  let t = await trace({ a: { x: t0.cx, y: t0.cy }, b: { x: t0.cx - 80, y: t0.cy + 50 }, steps: 8, probe: T, pt: "tl" });
  check(t.worst < 1, `placed schedule moves from its body with the pointer (worst ${t.worst.toFixed(2)} px off)`);
  check(await page.evaluate(() => document.querySelector("[data-sheet-table]")?.classList.contains("is-picked")), "placed schedule stays picked after the drag");
  const bl = await page.evaluate(() => {
    const b = document.querySelector('[data-sheet-table] [data-sheet-table-handle="bl"]').getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  t = await trace({ a: { x: bl.x - 3, y: bl.y + 3 }, b: { x: bl.x - 43, y: bl.y + 33 }, steps: 8, probe: T, pt: "bl" });
  check(t.worst < 1, `placed schedule corner pressed 4 px off its middle does not jump (worst ${t.worst.toFixed(2)} px off)`);

  // In the plan.
  await page.mouse.dblclick(700, 560);
  await page.waitForTimeout(800);
  const ids = await page.evaluate(() => [...document.querySelectorAll("[data-shape-layer] .shape-mark")].map((e) => e.dataset.shapeId));
  const R = `.shape-mark[data-shape-id="${ids[0]}"] .shape-stroke`;
  let r = await rect(R);
  await page.mouse.click(r.cx, r.cy);
  await raf();
  const pads = await page.evaluate(() => [...document.querySelectorAll(".handle-layer .kit-pad")].map((e) => Math.round(Math.max(e.getBoundingClientRect().width, e.getBoundingClientRect().height))));
  check(pads.length > 0 && Math.max(...pads) <= 28, `mouse grab pads are the grabber plus 4 px (largest ${Math.max(...pads)} px)`);
  check(await page.evaluate(() => { const layer = document.querySelector(".handle-layer")?.parentElement; const devices = document.querySelector("[data-device-layer]"); return !!layer?.matches("[data-shape-handles]") && !!devices && !!(devices.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING); }), "the picked Shape's handles paint above every Shape, Device and tag");
  t = await trace({ a: { x: r.cx, y: r.cy }, b: { x: r.cx + 45, y: r.cy + 30 }, steps: 30, probe: R, pt: "tl" });
  console.log(`     moved Shape: held by a guide on ${t.held} of 30 frames, worst ${t.worst.toFixed(1)} px off`);
  check(t.held <= 15 && t.worst <= 6.5, "a moved Shape follows the pointer more often than a guide holds it, and a guide pulls 6 px at most");
  const br = await rect(`.handle[data-handle="br"][data-handle-shape="${ids[0]}"]`);
  t = await trace({ a: { x: br.cx + 3, y: br.cy + 3 }, b: { x: br.cx + 33, y: br.cy + 23 }, steps: 15, probe: R, pt: "br" });
  console.log(`     resized corner: worst ${t.worst.toFixed(1)} px off, biggest hop ${t.biggestHop.toFixed(1)} px`);
  check(t.worst <= 6.5, "a resized corner stays within the 6 px edge snap of the pointer");

  // Esc in the middle of a handle drag: the Shape goes back and stays picked.
  const br2 = await rect(`.handle[data-handle="br"][data-handle-shape="${ids[0]}"]`);
  const before = await rect(R);
  await page.mouse.move(br2.cx, br2.cy);
  await page.mouse.down();
  await page.mouse.move(br2.cx + 25, br2.cy + 18, { steps: 5 });
  await raf();
  const grown = await rect(R);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.waitForTimeout(300);
  const back = await rect(R);
  check(grown.w > before.w + 5 && Math.abs(back.w - before.w) < 0.5 && !!(await rect(`.handle-layer[data-shape-id="${ids[0]}"]`)), "Esc in a corner drag puts the Shape back and keeps it picked");

  const dev = await page.evaluate(() => document.querySelector(".device-mark[data-device-id]")?.dataset.deviceId);
  const D = `.device-mark[data-device-id="${dev}"] .figure-svg`;
  const d = await rect(D);
  t = await trace({ a: { x: d.cx, y: d.cy }, b: { x: d.cx + 120, y: d.cy + 61 }, steps: 12, probe: D });
  check(t.worst < 0.5, `a Device follows the pointer (worst ${t.worst.toFixed(2)} px off)`);

  // A route's points.
  const routeD = () => page.evaluate(() => document.querySelector('[data-pathway="feel-route"] path')?.getAttribute("d"));
  const leg = await rect('[data-pathway="feel-route"] path');
  await page.mouse.click(leg.x + leg.w / 4, leg.y + 1);
  await page.waitForTimeout(400);
  const G = '.pathway-grip[data-index="1"]';
  const g = await rect(G);
  const reach = await page.evaluate(([x, y]) => [4, 9, 12].map((dx) => !!document.elementFromPoint(x + dx, y)?.closest("[data-pathway-grip]")), [g.cx, g.cy]);
  check(reach[0] && reach[1] && !reach[2], "a route point takes a press up to 10 px from its middle, and no farther");
  const d0 = await routeD();
  await page.mouse.move(g.cx, g.cy);
  await page.mouse.down();
  await page.mouse.move(g.cx + 2, g.cy + 1);
  await page.mouse.up();
  check((await routeD()) === d0, "a click on a route point with 2 px of shake writes nothing");
  await page.mouse.move(g.cx + 2, g.cy + 1);
  await page.mouse.down();
  await page.mouse.move(g.cx + 30, g.cy - 20, { steps: 5 });
  await raf();
  const mid = await routeD();
  await page.keyboard.press("Escape");
  await page.mouse.move(g.cx + 50, g.cy - 40, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  check(mid !== d0 && (await routeD()) === d0 && !!(await rect(G)), "Esc puts a dragged route point back and the route stays picked");
  t = await trace({ a: { x: g.cx + 6, y: g.cy + 5 }, b: { x: g.cx + 46, y: g.cy - 25 }, steps: 10, probe: G });
  check(t.worst < 0.5, `a route point pressed off its middle follows the pointer (worst ${t.worst.toFixed(2)} px off)`);

  // A wall layout he draws himself: the grid step follows the zoom (Visio's variable grid).
  await page.evaluate((id) => document.querySelector(`[data-open-sheet="${id}"]`)?.click(), wallId);
  await page.waitForSelector("[data-hand-box]", { timeout: 20000 });
  await page.waitForTimeout(800);
  const boxId = await page.evaluate(() => [...document.querySelectorAll("[data-hand-box]")].at(-1)?.dataset.handBox);
  const B = `[data-hand-box="${boxId}"]`;
  const hb = await rect(B);
  t = await trace({ a: { x: hb.cx + 3, y: hb.cy + 2 }, b: { x: hb.cx - 57, y: hb.cy - 28 }, steps: 30, probe: B, pt: "tl" });
  console.log(`     wall box: worst ${t.worst.toFixed(1)} px off, biggest hop ${t.biggestHop.toFixed(1)} px`);
  check(t.worst <= 4.5 && t.biggestHop <= 8.5, "a wall box steps 8 px at most and stays within half a step of the pointer");
} catch (error) {
  console.log("FAIL", error?.message ?? error);
  failures += 1;
} finally {
  await browser.close();
}
check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(" | ")})`);
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
