// AutoCAD's Geometric center, Extension and Parallel object snaps (Autodesk Help, "Object Snap Tab
// (Drafting Settings Dialog Box)"), on the floor plan with the Line tool.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/osnap-more-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "osnap-more-shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--disable-partial-raster"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (name, ok, detail = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`); };
const shapes = async (n = 0) => {
  for (let i = 0; i < 24; i++) {
    const s = (await jobs(page))[SCHOOL]?.sections.flatMap((x) => x.sheets).find((x) => x.id === "B1")?.shapes;
    if (s && s.length >= n) return s;
    await wait(250);
  }
  return [];
};
const typeCmd = async (word) => { await page.keyboard.type(word); await page.keyboard.press("Space"); await wait(450); };
const tip = () => page.evaluate(() => document.querySelector("[data-track-tip]")?.textContent ?? "");
const glyph = () => page.evaluate(() => [...document.querySelectorAll(".snap-glyph[data-snap-kind]")].find((n) => n.getBoundingClientRect().width > 0)?.getAttribute("data-snap-kind") ?? "none");
// Pointer moves in small steps, the way a hand moves, so each step is a real pointermove.
const glide = async (to, steps = 8) => { await page.mouse.move(to.x, to.y, { steps }); await wait(120); };

await page.goto(`${base.replace(/\/$/, "")}/index.html?reset`, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await openSheetTab(page, "B1");
const vp = await page.locator("[data-viewport]").boundingBox();
await page.mouse.dblclick(vp.x + vp.width * 0.08, vp.y + vp.height * 0.9);
await wait(800);

const ids = async () => new Set((await shapes()).map((s) => s.id));
const fresh = async (before) => (await shapes()).filter((s) => !before.has(s.id));
const A = { x: vp.x + vp.width * 0.2, y: vp.y + vp.height * 0.25 };
// At 30°, a polar angle, so polar tracking leaves the click where it is.
const B = { x: A.x + 150, y: A.y + 150 * Math.tan(Math.PI / 6) };

// 1. A slanting Line, from A to B.
let before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.mouse.click(A.x, A.y); await wait(150);
await page.mouse.click(B.x, B.y); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
const [L1] = await fresh(before);
check("a slanting Line is drawn", L1?.geom.kind === "line");
const a = L1.geom.a, b = L1.geom.b;
const s = (B.x - A.x) / (b.xIn - a.xIn);
const toScreen = (p) => ({ x: A.x + (p.xIn - a.xIn) * s, y: A.y + (p.yIn - a.yIn) * s });
const dir = { x: (b.xIn - a.xIn) / Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn), y: (b.yIn - a.yIn) / Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn) };
const offLine = (p) => Math.abs((p.xIn - a.xIn) * (b.yIn - a.yIn) - (p.yIn - a.yIn) * (b.xIn - a.xIn)) / Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);

// 2. Extension: rest on B, then run on past it.
before = await ids();
await page.mouse.move(B.x + 200, B.y - 200);
await typeCmd("l");
await glide({ x: B.x + 1, y: B.y + 1 });
await wait(700);
await glide({ x: B.x + dir.x * 110 + 3, y: B.y + dir.y * 110 - 3 }, 12);
const extTip = await tip();
check("past the rested end, the tooltip says Extension", extTip.startsWith("Extension"), extTip);
await page.screenshot({ path: path.join(out, "1-extension.png") });
await page.mouse.click(B.x + dir.x * 110 + 3, B.y + dir.y * 110 - 3); await wait(150);
await page.mouse.click(B.x + dir.x * 110 + 60, B.y + dir.y * 110 + 90); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
let [L2] = await fresh(before);
check("the new Line starts on the first Line's extension", L2 && offLine(L2.geom.a) < 1e-6, L2 ? `off by ${offLine(L2.geom.a)}` : "no line");
check("and past its end, not on it", L2 && Math.hypot(L2.geom.a.xIn - b.xIn, L2.geom.a.yIn - b.yIn) > 0.5);
const overlayAfter = await page.evaluate(() => document.querySelectorAll("[data-track-tip], .track-guide").length);
check("Escape leaves no guide or tooltip behind", overlayAfter === 0, String(overlayAfter));

// 3. Geometric center of a closed Polygon: a trapezoid, whose centroid is not its box's middle.
const C = { x: A.x + 320, y: A.y };
const ring = [C, { x: C.x + 200, y: C.y }, { x: C.x + 140, y: C.y + 130 }, { x: C.x, y: C.y + 130 }];
before = await ids();
await page.mouse.move(C.x + 300, C.y + 300);
await typeCmd("pol");
for (const p of ring) { await page.mouse.click(p.x, p.y); await wait(150); }
await page.mouse.click(C.x, C.y); await wait(400);
await page.keyboard.press("Escape"); await wait(500);
const [poly] = await fresh(before);
check("a closed Polygon is drawn", poly?.geom.kind === "polyline" && poly.geom.closed, poly?.geom.kind);
let cx = 0, cy = 0, ar = 0;
const pts = poly.geom.points;
for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; const c = p.xIn * q.yIn - q.xIn * p.yIn; ar += c; cx += (p.xIn + q.xIn) * c; cy += (p.yIn + q.yIn) * c; }
const centroid = { xIn: cx / (3 * ar), yIn: cy / (3 * ar) };
const gsc = toScreen(centroid);
before = await ids();
await page.mouse.move(gsc.x + 200, gsc.y + 250);
await typeCmd("l");
await glide({ x: gsc.x + 4, y: gsc.y - 3 });
const g = await glyph();
check("near the trapezoid's centroid, the Geometric center mark shows", g === "gcenter", g);
await page.screenshot({ path: path.join(out, "2-gcenter.png") });
await page.mouse.click(gsc.x + 4, gsc.y - 3); await wait(150);
await page.mouse.click(gsc.x + 90, gsc.y + 120); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
const [L3] = await fresh(before);
check("the Line starts exactly on the centroid", L3 && Math.hypot(L3.geom.a.xIn - centroid.xIn, L3.geom.a.yIn - centroid.yIn) < 1e-6);

// 4. Parallel starts off; turn it on in the Snap menu.
await page.click('[data-flyout="snap"]'); await wait(300);
const parRow = page.locator('[data-snap-kind="parallel"][role="menuitemcheckbox"]');
check("the Snap menu lists Parallel, off at first", (await parRow.getAttribute("aria-checked")) === "false");
check("and Extension and Geometric center, on", (await page.getAttribute('[data-snap-kind="extension"][role="menuitemcheckbox"]', "aria-checked")) === "true" && (await page.getAttribute('[data-snap-kind="gcenter"][role="menuitemcheckbox"]', "aria-checked")) === "true");
await page.screenshot({ path: path.join(out, "4-snap-menu.png") });
await parRow.click(); await wait(300);
check("one click turns Parallel on", (await parRow.getAttribute("aria-checked")) === "true");
await page.keyboard.press("Escape"); await wait(300);
if (await page.locator(".snap-menu:not([hidden])").count()) { await page.click('[data-flyout="snap"]'); await wait(300); }

// 5. Parallel: first point, rest on the first Line, come back along its angle.
const P0 = { x: A.x, y: A.y + 230 };
before = await ids();
await page.mouse.move(P0.x + 300, P0.y + 200);
await typeCmd("l");
await page.mouse.click(P0.x, P0.y); await wait(200);
const onL1 = { x: A.x + (B.x - A.x) * 0.3, y: A.y + (B.y - A.y) * 0.3 };
await glide(onL1, 14);
await wait(700);
await glide({ x: onL1.x + 1, y: onL1.y + 0.5 }, 2);
const mark = await page.locator("[data-track-parallel]").count();
check("resting on the Line takes its angle (the // mark shows)", mark === 1, String(mark));
const far = { x: P0.x + dir.x * 140 - 3, y: P0.y + dir.y * 140 + 3 };
await glide({ x: P0.x + 40, y: P0.y + 60 }, 10);
await glide(far, 10);
const parTip = await tip();
check("back near the angle from the first point, the tooltip says Parallel", parTip.startsWith("Parallel"), parTip);
await page.screenshot({ path: path.join(out, "3-parallel.png") });
await page.mouse.click(far.x, far.y); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
const [L4] = await fresh(before);
const cross = L4 ? Math.abs((L4.geom.b.xIn - L4.geom.a.xIn) * (b.yIn - a.yIn) - (L4.geom.b.yIn - L4.geom.a.yIn) * (b.xIn - a.xIn)) : 1;
check("the new Line runs exactly parallel to the first", L4 && cross < 1e-6, String(cross));
check("the // mark goes when the command ends", (await page.locator("[data-track-parallel]").count()) === 0);

// 6. Parallel off again: no // mark however long the pointer rests.
await page.click('[data-flyout="snap"]'); await wait(300);
await parRow.click(); await wait(300);
await page.keyboard.press("Escape"); await wait(300);
if (await page.locator(".snap-menu:not([hidden])").count()) { await page.click('[data-flyout="snap"]'); await wait(300); }
await page.mouse.move(P0.x + 300, P0.y + 260);
await typeCmd("l");
await page.mouse.click(P0.x + 20, P0.y + 120); await wait(200);
await glide(onL1, 14);
await wait(700);
await glide({ x: onL1.x + 1, y: onL1.y }, 2);
check("with Parallel off, resting on a line takes nothing", (await page.locator("[data-track-parallel]").count()) === 0);
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(400);

check("no page errors", errors.length === 0, errors.join(" | "));
console.log(failures === 0 ? "all passed" : `${failures} failed`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
