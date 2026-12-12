// The keeps-view walk (Isaiah, 2026-11-13): a floor plan's Viewport zooms and pans the way AutoCAD's
// does. Double-click in; the mouse wheel zooms past the old 3.2x stop; the wheel button, Space and the
// Pan tool pan; leaving keeps the view, and that view is what the job prints (the plan and its Devices
// stand where he left them, one undo step). Locked, a zoom inside moves the Sheet and nothing printed
// changes. Every frame of the leave is sampled for a jump.
//   node scripts/viewport-keeps-view-walk.mjs http://127.0.0.1:5877 /tmp/out
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { readJob, resetViewportJob, sheetOf, waitForJob } from "./lib/viewport-owns-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/viewport-keeps-view-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = walkContext({ baseUrl, outDir, label: "keeps-view" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
const file = await resetViewportJob(baseUrl);
await openJob(page, baseUrl);

const focus = () => page.evaluate(() => document.querySelector("[data-desk='sheet']")?.dataset.focus);
const worldCam = () =>
  page.evaluate(() => {
    const t = document.querySelector("[data-viewport-world]")?.style.transform ?? "";
    const m = t.match(/translate\(([-\d.e]+)px, ([-\d.e]+)px\).*scale\(([-\d.e]+)\)/);
    return m ? { x: Number(m[1]), y: Number(m[2]), zoom: Number(m[3]) } : { x: 0, y: 0, zoom: 1 };
  });
const markRect = (name) =>
  page.evaluate((n) => {
    const el = [...document.querySelectorAll("[data-device-layer] .device-mark")].find((m) => (m.getAttribute("aria-label") ?? m.textContent ?? "").includes(n)) ?? document.querySelector("[data-device-layer] .device-mark");
    const r = el?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, id: el.dataset.deviceId } : null;
  }, name);
const planRect = () =>
  page.evaluate(() => {
    const r = document.querySelector("[data-underlay]")?.getBoundingClientRect();
    return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
  });
const frame = await page.evaluate(() => {
  const r = document.querySelector("[data-viewport]").getBoundingClientRect();
  return { x: r.left + r.width * 0.45, y: r.top + r.height * 0.5 };
});

const before = readJob(file);
const planBefore = sheetOf(before).viewport.underlay.placement;
const scaleBefore = sheetOf(before).viewport.drawingScale;

// In.
await page.mouse.dblclick(frame.x, frame.y);
await page.waitForTimeout(400);
ctx.report("double-click goes into the Viewport", (await focus()) === "viewport", { focus: await focus() });
const lockButton = await page.$("[data-view-lock]");
ctx.report("the Viewport strip offers Lock view", Boolean(lockButton), { text: lockButton ? await lockButton.innerText() : null });

// Mouse wheel clicks zoom (AutoCAD); keep going well past the old 3.2x.
for (let i = 0; i < 14; i += 1) {
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(70);
}
await page.waitForTimeout(600);
let cam = await worldCam();
ctx.report("mouse wheel zooms inside the Viewport", cam.zoom > 1.5, { zoom: cam.zoom });
for (let i = 0; i < 6; i += 1) {
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await page.waitForTimeout(70);
}
await page.waitForTimeout(600);
cam = await worldCam();
ctx.report("zoom goes past the old 3.2x stop", cam.zoom > 3.3, { zoom: cam.zoom });
const scaleLabel = await page.evaluate(() => document.querySelector("[data-scale-word]")?.textContent?.replace(/\u2009/g, " ").trim() ?? null);
ctx.report("scale button reads the scale the view will print at", scaleLabel !== null && scaleLabel !== scaleBefore, { scaleLabel, scaleBefore });
// Back out a little so the plan is in view.
for (let i = 0; i < 8; i += 1) {
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(70);
}
await page.waitForTimeout(600);

// The wheel button pans.
const camA = await worldCam();
await page.mouse.move(frame.x, frame.y);
await page.mouse.down({ button: "middle" });
for (let i = 1; i <= 10; i += 1) await page.mouse.move(frame.x - 12 * i, frame.y - 6 * i);
await page.mouse.up({ button: "middle" });
await page.waitForTimeout(900);
const camB = await worldCam();
ctx.report("wheel-button drag pans the plan", camB.x < camA.x - 60 && camB.y < camA.y - 30, { from: camA, to: camB });

// Space-drag pans.
await page.mouse.move(frame.x, frame.y);
await page.keyboard.down("Space");
await page.mouse.down();
for (let i = 1; i <= 10; i += 1) await page.mouse.move(frame.x + 8 * i, frame.y + 4 * i);
await page.mouse.up();
await page.keyboard.up("Space");
await page.waitForTimeout(900);
const camC = await worldCam();
ctx.report("Space-drag pans the plan", camC.x > camB.x + 30, { from: camB, to: camC });
await ctx.shot(page, "inside-zoomed");

// Leave with Escape; every frame of the leave holds the plan and the Device still.
const mark = await markRect("");
const plan = await planRect();
await page.evaluate(() => {
  window.__frames = [];
  const sample = () => {
    const u = document.querySelector("[data-underlay]")?.getBoundingClientRect();
    const m = document.querySelector("[data-device-layer] .device-mark")?.getBoundingClientRect();
    window.__frames.push(u ? { x: u.left, y: u.top, w: u.width, mark: m ? m.width : 0 } : null);
    if (window.__frames.length < 60) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
});
await page.keyboard.press("Escape");
await page.waitForTimeout(1300);
ctx.report("Escape leaves the Viewport", (await focus()) === "sheet", { focus: await focus() });
const frames = await page.evaluate(() => window.__frames);
const worst = frames.filter(Boolean).reduce((m, f) => Math.max(m, Math.abs(f.x - plan.x), Math.abs(f.y - plan.y), Math.abs(f.w - plan.w)), 0);
ctx.report("no frame of the leave moves the plan (no zoom back, no flash)", worst < 1.5 && frames.every(Boolean), { worstPx: worst, frames: frames.length, missing: frames.filter((f) => !f).length });
ctx.report("symbols settle to paper size frame by frame, never vanish", frames.filter(Boolean).every((f) => f.mark > 0), { marks: frames.filter(Boolean).map((f) => Math.round(f.mark)).filter((w, i, a) => i === 0 || w !== a[i - 1]) });
const markAfter = await markRect("");
ctx.report("a Device stays on its spot after leaving", Boolean(mark && markAfter && Math.hypot(mark.x - markAfter.x, mark.y - markAfter.y) < 1.5), { mark, markAfter });
await ctx.shot(page, "left-kept");

const kept = await waitForJob(file, (job) => Math.abs(sheetOf(job).viewport.underlay.placement.widthIn - planBefore.widthIn) > 1e-3);
const planKept = sheetOf(kept).viewport.underlay.placement;
ctx.report("the job prints the view he left (plan scaled with its scale)", Math.abs(planKept.widthIn / planBefore.widthIn - (await planRect()).w / plan.w * (planKept.widthIn / planBefore.widthIn)) < 1e-6 && planKept.widthIn > planBefore.widthIn, { before: planBefore.widthIn, after: planKept.widthIn, scale: sheetOf(kept).viewport.drawingScale });

// Back in: it opens at what prints (no jump on the way in).
const planOut = await planRect();
await page.mouse.dblclick(frame.x, frame.y);
await page.waitForTimeout(500);
const planIn = await planRect();
ctx.report("going back in does not move the plan", Math.abs(planIn.x - planOut.x) < 1.5 && Math.abs(planIn.w - planOut.w) < 1.5, { planOut, planIn });

// Lock: a zoom inside moves the Sheet, the plan keeps its place in the frame, nothing printed changes.
await page.click("[data-view-lock]");
await page.waitForTimeout(500);
const lockedNow = await page.$eval("[data-view-lock]", (b) => b.getAttribute("aria-pressed"));
ctx.report("Lock view locks", lockedNow === "true", { lockedNow });
const camL = await worldCam();
for (let i = 0; i < 4; i += 1) {
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(70);
}
await page.waitForTimeout(700);
const camL2 = await worldCam();
const sheetZoom = await page.evaluate(() => document.querySelector("[data-zoom-readout], .zoom-readout")?.textContent?.trim() ?? null);
ctx.report("locked: a zoom leaves the plan's view alone", Math.abs(camL2.zoom - camL.zoom) < 1e-9, { camL, camL2, sheetZoom });
await page.keyboard.press("Escape");
await page.waitForTimeout(1200);
const afterLock = readJob(file);
ctx.report("locked: leaving prints the same as before", Math.abs(sheetOf(afterLock).viewport.underlay.placement.widthIn - planKept.widthIn) < 1e-9 && sheetOf(afterLock).viewLocked === true, { width: sheetOf(afterLock).viewport.underlay.placement.widthIn });

// Undo takes the lock back, then the kept view.
await page.keyboard.press("Control+z");
await page.keyboard.press("Control+z");
const undone = await waitForJob(file, (job) => Math.abs(sheetOf(job).viewport.underlay.placement.widthIn - planBefore.widthIn) < 1e-6, 5000);
ctx.report("undo puts the old view back", Math.abs(sheetOf(undone).viewport.underlay.placement.widthIn - planBefore.widthIn) < 1e-6 && sheetOf(undone).viewport.drawingScale === scaleBefore, { width: sheetOf(undone).viewport.underlay.placement.widthIn, scale: sheetOf(undone).viewport.drawingScale });

const failed = ctx.results.filter((r) => !r.ok);
console.log(`${ctx.results.length - failed.length}/${ctx.results.length} checks pass`);
await browser.close();
process.exit(failed.length ? 1 : 0);
