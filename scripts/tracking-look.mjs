// Snap tracking (F11) and polar tracking (F10), used the way he would: rest on
// a line's end to pick it up, slide along its guide, stop where two guides
// cross, follow a polar guide, and type a length on a guide. Pictures go in
// docs/ui/tracking/; it prints one JSON line and fails when a check fails.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/tracking-look.mjs http://127.0.0.1:5987 docs/ui/tracking 1366 768
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { resetViewportJob, sheetOf, waitForJob } from "./lib/viewport-owns-kit.mjs";

const [baseUrl, outDir, w = "1366", h] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/tracking-look.mjs <base url> <out dir> [width] [height]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width, height: Number(h ?? (phone ? 844 : 768)) } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const checks = {};
const shot = (name) => page.screenshot({ path: `${outDir}/${name}-${width}.png` });
const tip = () => page.evaluate(() => document.querySelector("[data-track-tip] text")?.textContent ?? "");
const acquired = () => page.locator(".track-acquired").count();
const pause = (ms) => page.waitForTimeout(ms);

const file = await resetViewportJob(baseUrl);
await openJob(page, baseUrl);
const box = await page.locator("[data-viewport]").first().boundingBox();
const c = { x: box.x + box.width * 0.45, y: box.y + box.height * 0.5 };
const at = (dx, dy) => ({ x: c.x + dx, y: c.y + dy });
await page.mouse.dblclick(c.x, c.y);
await pause(600);

/** Arm a tool the way he types it: the letters, then Enter. */
async function arm(word) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await pause(150);
  await page.keyboard.type(word);
  await pause(250);
  await page.keyboard.press("Enter");
  await pause(300);
}

/** Rest the pointer on a point long enough to pick it up, then leave it. */
async function rest(p) {
  await page.mouse.move(p.x - 6, p.y - 6);
  await page.mouse.move(p.x, p.y, { steps: 3 });
  await pause(800);
}

const u = phone ? 60 : 150;
const shapesNow = async () => (sheetOf(await waitForJob(file, () => true, 10)).shapes ?? []).filter((s) => s.geom.kind === "line");
// Two lines to track from: one across, one down.
const A1 = at(-u, -u * 0.7);
const A2 = at(u * 0.3, -u * 0.7);
const B1 = at(u * 0.9, u * 0.15);
const B2 = at(u * 0.9, u * 0.8);
for (const [p, q] of [[A1, A2], [B1, B2]]) {
  // Once is the default: the tool goes down after one Line.
  await arm("line");
  await page.mouse.click(p.x, p.y);
  await pause(150);
  await page.mouse.click(q.x, q.y);
  await pause(300);
}
const job = await waitForJob(file, (j) => (sheetOf(j).shapes ?? []).filter((s) => s.geom.kind === "line").length >= 2, 6000);
const lines = (sheetOf(job).shapes ?? []).filter((s) => s.geom.kind === "line");
checks.twoLines = lines.length >= 2;

// 1. Acquire: rest on the first line's right end, then slide down its guide.
await arm("line");
await rest(A2);
await page.mouse.move(A2.x + 2, A2.y + u * 0.9, { steps: 6 });
await pause(200);
checks.acquire = { marks: await acquired(), tip: await tip() };
checks.acquireOk = checks.acquire.marks === 1 && /^Endpoint: .+ at 270°$/.test(checks.acquire.tip);
await shot("t01-acquire");

// 2. Two guides cross: pick up the second line's top end too, then come near where they meet.
await rest(B1);
await page.mouse.move(A2.x + 3, B1.y - 2, { steps: 6 });
await pause(200);
checks.crossing = { marks: await acquired(), tip: await tip() };
checks.crossingOk = checks.crossing.marks === 2 && /^Endpoint at (90|270)°, Endpoint at (0|180)°$|^Endpoint at (0|180)°, Endpoint at (90|270)°$/.test(checks.crossing.tip);
await shot("t02-guide-crossing");

// 3. Polar: start a line in the clear and lean it near 30°.
await arm("line");
const P = at(-u * 1.1, u * 0.6);
await page.mouse.click(P.x, P.y);
await pause(200);
const r = u * 1.2;
await page.mouse.move(P.x + r * Math.cos(Math.PI / 6) + 1, P.y - r * Math.sin(Math.PI / 6) + 2, { steps: 6 });
await pause(200);
checks.polar = { tip: await tip() };
checks.polarOk = /^Polar: .+ at 30°$/.test(checks.polar.tip);
await shot("t03-polar");

// 4. Direct distance: on the guide left of the first line's left end, type 2; then 2 again straight down.
await arm("line");
await rest(A1);
await page.mouse.move(A1.x - u * 0.6, A1.y + 2, { steps: 6 });
await pause(200);
checks.distanceGuide = await tip();
await page.keyboard.type("2");
await pause(150);
await shot("t04-direct-distance");
await page.keyboard.press("Enter");
await pause(300);
// The point lands where the length says, not under the pointer: go straight down from it.
const first = await page.evaluate(() => {
  const r = document.querySelector(".draft-cross")?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
});
const placedFirst = Boolean(first);
const from = first ?? A1;
await page.mouse.move(from.x + 3, from.y + u * 0.5, { steps: 4 });
await page.mouse.move(from.x + 1, from.y + u * 0.6, { steps: 2 });
await pause(200);
checks.secondGuide = await tip();
await page.keyboard.type("2");
await page.keyboard.press("Enter");
await pause(400);
const after = await waitForJob(file, (j) => (sheetOf(j).shapes ?? []).filter((s) => s.geom.kind === "line").length >= 3, 6000);
const made = (sheetOf(after).shapes ?? []).filter((s) => s.geom.kind === "line");
const fresh = made[made.length - 1]?.geom;
const left = lines[0].geom.a.xIn < lines[0].geom.b.xIn ? lines[0].geom.a : lines[0].geom.b;
if (fresh && made.length >= 3) {
  const len = Math.hypot(fresh.b.xIn - fresh.a.xIn, fresh.b.yIn - fresh.a.yIn);
  const off = left.xIn - fresh.a.xIn;
  checks.distance = { placedFirst, len, off, dy: fresh.a.yIn - left.yIn, dx2: fresh.b.xIn - fresh.a.xIn };
  checks.distanceOk = Math.abs(fresh.a.yIn - left.yIn) < 1e-6 && Math.abs(off - len) < 1e-6 && Math.abs(fresh.b.xIn - fresh.a.xIn) < 1e-6 && fresh.b.yIn > fresh.a.yIn;
} else {
  checks.distanceOk = false;
}
await shot("t05-direct-distance-placed");

// 5. F11 turns snap tracking off and on, and says so on the status line; the
// Snap menu lists both switches and the angle (one magnet in the strip, UI audit 25).
await page.keyboard.press("Escape");
const pressed = () => page.locator(".bottom-strip [data-object-track-toggle]").first().getAttribute("aria-checked").catch(() => null);
const said = () => page.evaluate(() => document.querySelector(".toast")?.textContent?.trim() ?? "");
const before = await pressed();
await page.keyboard.press("F11");
await pause(300);
const flipped = await pressed();
const offWords = await said();
await page.keyboard.press("F11");
await pause(300);
checks.f11 = { before, flipped, back: await pressed(), offWords, onWords: await said() };
checks.f11Ok = phone || (before === "true" && flipped === "false" && checks.f11.back === "true" && /Snap tracking is off/.test(offWords));
if (!phone) {
  await page.click('.bottom-strip [data-flyout="snap"]');
  await pause(300);
  await shot("t06-snap-menu");
}

const pass = Boolean(checks.twoLines && checks.acquireOk && checks.crossingOk && checks.polarOk && checks.distanceOk && checks.f11Ok) && errors.length === 0;
console.log(JSON.stringify({ width, pass, ...checks, errors }));
await browser.close();
if (!pass) process.exitCode = 1;
