// Two AutoCAD commands on the floor plan (Autodesk Help):
//  - BREAK (BR): the pick is the first break point, the second point takes the part between off;
//    past an end takes the end off, @ splits with no gap, F picks a new first point, a Circle loses the
//    counterclockwise piece. Break at Point: "Closed objects such as circles cannot be broken at a single point."
//  - OVERKILL: Delete Duplicate Objects: duplicates go, overlapping Lines at one angle combine.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/break-overkill-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "break-overkill-shots"] = process.argv.slice(2);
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
const tool = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);
// Every toast since the last look (a "Saved" toast can follow a message within a moment).
await page.addInitScript(() => {
  window.__toasts = [];
  new MutationObserver(() => document.querySelectorAll(".toast").forEach((t) => { const x = t.textContent.trim(); if (x && window.__toasts.at(-1) !== x) window.__toasts.push(x); })).observe(document, { subtree: true, childList: true, characterData: true });
});
const hint = () => page.evaluate(() => window.__toasts.splice(0).join(" | "));
const inViewport = async () => {
  if ((await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus)) === "viewport") return;
  await page.mouse.dblclick(bare.x, bare.y);
  await wait(800);
};
const promptText = () => page.evaluate(() => (document.querySelector("[data-edit-prompt], .command-prompt, [data-command-prompt]")?.textContent ?? "") + " | " + (document.querySelector(".desk-hint")?.textContent ?? ""));
const zoomNow = () => page.evaluate(() => document.querySelector("[data-zoom-value]")?.textContent?.trim() ?? "");
const scrollNow = () => page.evaluate(() => { const v = document.querySelector("[data-viewport]"); return v ? `${v.getAttribute("style") ?? ""}|${document.querySelector("[data-desk]")?.scrollLeft},${document.querySelector("[data-desk]")?.scrollTop}` : ""; });
const typeCmd = async (word) => { await page.keyboard.type(word); await page.keyboard.press("Space"); await wait(450); };

await page.goto(`${base.replace(/\/$/, "")}/index.html?reset`, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await openSheetTab(page, "B1");
const vp = await page.locator("[data-viewport]").boundingBox();
const bare = { x: vp.x + vp.width * 0.08, y: vp.y + vp.height * 0.9 };
await page.mouse.dblclick(bare.x, bare.y);
await wait(800);



const len = (g) => Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn);
const draw = async (kind, pts) => {
  await page.mouse.move(pts[0].x + 400, pts[0].y + 300);
  await typeCmd(kind);
  for (const p of pts) { await page.mouse.click(p.x, p.y); await wait(150); }
  await wait(250);
  await page.keyboard.press("Escape");
  await wait(500);
};
const undoLabel = () => page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"));
const fresh = async (before) => (await shapes()).filter((s) => !before.has(s.id));
const ids = async () => new Set((await shapes()).map((s) => s.id));
const A = { x: vp.x + vp.width * 0.12, y: vp.y + vp.height * 0.22 };

// ---- BREAK, two points ----
let before = await ids();
await draw("l", [A, { x: A.x + 300, y: A.y }]);
const [line] = await fresh(before);
check("a Line is drawn", line?.geom.kind === "line");
const total = len(line.geom);
// Screen to Sheet inches, from the Line's own ends.
const k = (line.geom.b.xIn - line.geom.a.xIn) / 300;
const toIn = (p) => ({ xIn: line.geom.a.xIn + (p.x - A.x) * k, yIn: line.geom.a.yIn + (p.y - A.y) * k });
await page.mouse.move(A.x + 400, A.y + 300);
await typeCmd("br");
check("BR arms Break and asks for the first break point", (await tool()) === "break" && /first break point/i.test(await promptText()), await promptText());
await page.mouse.click(A.x + 60, A.y);
await wait(300);
check("the pick is the first point; it asks for the second", /second break point/i.test(await promptText()), await promptText());
await page.mouse.move(A.x + 120, A.y + 4, { steps: 4 });
await page.mouse.move(A.x + 150, A.y + 8, { steps: 4 });
await wait(200);
const cut = await page.evaluate(() => document.querySelector("[data-edit-overlay] .edit-cut path")?.getAttribute("d") ?? "");
check("the piece that will go shows as the pointer moves", cut.length > 0, cut.slice(0, 60));
await page.screenshot({ path: path.join(out, "break-preview.png") });
before = await ids();
await page.mouse.click(A.x + 150, A.y + 8);
await wait(700);
const pieces = (await fresh(before)).sort((p, q) => Math.min(p.geom.a.xIn, p.geom.b.xIn) - Math.min(q.geom.a.xIn, q.geom.b.xIn));
const ratio = pieces.map((p) => len(p.geom) / total);
check("the part between the points goes: two Lines, about 1/5 and 1/2 of it", pieces.length === 2 && Math.abs(ratio[0] - 0.2) < 0.03 && Math.abs(ratio[1] - 0.5) < 0.03, ratio.map((r) => r.toFixed(3)).join(", "));
check("one undo step, named Break", (await undoLabel()) === "Undo Break", await undoLabel());
check("Break stays on for the next one", (await tool()) === "break", await tool());

// Past an end: the second piece loses its right end.
const right = pieces[1];
const rlen = len(right.geom);
await page.mouse.click(A.x + 220, A.y);
await wait(300);
before = await ids();
await page.mouse.click(A.x + 380, A.y - 30);
await wait(700);
const trimmed = await fresh(before);
check("a second point past the end takes that end off", trimmed.length === 1 && Math.abs(len(trimmed[0].geom) / rlen - 70 / 150) < 0.04, trimmed.map((t) => (len(t.geom) / rlen).toFixed(3)).join(","));

// @: no gap.
const left = pieces[0];
await page.mouse.click(A.x + 30, A.y);
await wait(300);
before = await ids();
await page.keyboard.press("@");
await wait(700);
const split = await fresh(before);
check("@ splits at the first point with no gap", split.length === 2 && Math.abs(len(split[0].geom) + len(split[1].geom) - len(left.geom)) < 1e-6, split.map((s) => len(s.geom).toFixed(3)).join(" + "));

// F: a new first point.
before = await ids();
await draw("l", [{ x: A.x, y: A.y + 60 }, { x: A.x + 300, y: A.y + 60 }]);
const [l2] = await fresh(before);
await page.mouse.move(A.x + 400, A.y + 300);
await typeCmd("br");
await page.mouse.click(A.x + 250, A.y + 60);
await wait(300);
await page.keyboard.press("f");
await wait(200);
check("F asks for a new first point", /click the first break point/i.test(await promptText()), await promptText());
await page.mouse.click(A.x + 90, A.y + 60);
await wait(300);
before = await ids();
await page.mouse.click(A.x + 210, A.y + 60);
await wait(700);
const fp = (await fresh(before)).map((p) => len(p.geom) / len(l2.geom)).sort();
check("the gap runs from the new first point: pieces 0.3 and 0.3", fp.length === 2 && Math.abs(fp[0] - 0.3) < 0.03 && Math.abs(fp[1] - 0.3) < 0.03, fp.map((r) => r.toFixed(3)).join(", "));

// A Circle: the counterclockwise piece from the first point to the second goes.
await page.keyboard.press("Escape");
await wait(300);
const C = { x: A.x + 120, y: A.y + 200 };
before = await ids();
await draw("c", [C, { x: C.x + 60, y: C.y }]);
const [circle] = await fresh(before);
check("a Circle is drawn", circle?.geom.kind === "circle");
await page.mouse.move(A.x + 400, A.y + 300);
await typeCmd("br");
await page.mouse.click(C.x + 60, C.y);
await wait(300);
before = await ids();
await page.mouse.click(C.x, C.y - 60);
await wait(700);
const arc = (await fresh(before))[0];
const turn = (r) => ((r % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
const g = circle.geom;
const angleAt = (p) => { const q = toIn(p); return turn(Math.atan2(q.yIn - g.cy, q.xIn - g.cx)); };
const a1 = angleAt({ x: C.x + 60, y: C.y });
const a2 = angleAt({ x: C.x, y: C.y - 60 });
const sweep = arc ? turn(arc.geom.endRad - arc.geom.startRad) : 0;
// The kept Arc runs from the first point the long way (clockwise as seen) to the second.
check("it becomes an Arc from the first point round to the second, the counterclockwise piece gone", arc?.geom.kind === "arc" && Math.abs(turn(arc.geom.startRad) - a1) < 0.05 && Math.abs(turn(arc.geom.endRad) - a2) < 0.05 && sweep > Math.PI, arc ? `start ${turn(arc.geom.startRad).toFixed(3)} want ${a1.toFixed(3)}, end ${turn(arc.geom.endRad).toFixed(3)} want ${a2.toFixed(3)}` : "none");
await page.screenshot({ path: path.join(out, "break-circle.png") });

// Break at Point refuses a closed Shape.
const R = { x: A.x + 300, y: A.y + 160 };
await page.keyboard.press("Escape");
await wait(300);
before = await ids();
await draw("rec", [R, { x: R.x + 90, y: R.y + 60 }]);
const [rect] = await fresh(before);
await page.mouse.move(A.x + 400, A.y + 300);
await typeCmd("br");
await page.keyboard.press("b");
await wait(200);
check("B flips to Point", /where it breaks/i.test(await promptText()), await promptText());
await hint();
await page.mouse.click(R.x + 90, R.y + 30);
await wait(500);
check("Break at Point refuses the Rectangle and leaves it whole", /can.t break at one point/i.test(await hint()) && (await shapes()).some((s) => s.id === rect.id));
await page.keyboard.press("b");
await page.keyboard.press("b");
await page.keyboard.press("Escape");
await wait(300);
await page.keyboard.press("Escape");
await wait(300);
await inViewport();

// ---- OVERKILL ----
const O = { x: A.x + 40, y: A.y + 330 };
before = await ids();
await draw("l", [O, { x: O.x + 200, y: O.y }]);
await draw("l", [O, { x: O.x + 200, y: O.y }]);
await draw("l", [{ x: O.x + 120, y: O.y }, { x: O.x + 320, y: O.y }]);
const three = await fresh(before);
check("three Lines on one line are drawn: a copy and a partial overlap", three.length === 3);
// Pick them with a window, then the right-click row.
await page.mouse.move(O.x - 20, O.y - 25);
await page.mouse.down();
await page.mouse.move(O.x + 200, O.y + 10, { steps: 6 });
await page.mouse.move(O.x + 345, O.y + 25, { steps: 6 });
await page.mouse.up();
await wait(400);
await page.mouse.click(O.x + 60, O.y, { button: "right" });
await wait(400);
const row = page.locator('[data-canvas-menu] [data-canvas-item="overkill"]').first();
check("the right-click menu offers Delete duplicates…", await row.isVisible().catch(() => false));
await row.click();
await wait(400);
check("its window opens on the picked Shapes, with AutoCAD's defaults", await page.isVisible("[data-overkill] .dialog") && /picked/i.test(await page.textContent(".overkill-scope")) && (await page.isChecked('[data-ok="optimize"]')) && (await page.isChecked('[data-ok="partial"]')) && !(await page.isChecked('[data-ok="end"]')), await page.textContent(".overkill-scope").catch(() => ""));
await page.screenshot({ path: path.join(out, "overkill.png") });
await hint();
const n1 = (await shapes()).length;
await page.click("[data-ok-go]");
await wait(800);
const said = await hint();
const after = await shapes();
const kept = after.filter((s) => three.some((t) => t.id === s.id));
check("the copy goes and the overlap combines into one Line", after.length === n1 - 2 && kept.length === 1 && Math.abs(len(kept[0].geom) / len(three[0].geom) - 1.6) < 0.04, `${n1} -> ${after.length}, ${kept.map((k) => (len(k.geom) / len(three[0].geom)).toFixed(3))}`);
check("it says what it did", /2 deleted, 1 combined/.test(said), said);
check("one undo step, named Delete duplicates", (await undoLabel()) === "Undo Delete duplicates", await undoLabel());
await page.keyboard.press("Control+z");
await wait(700);
check("Ctrl+Z puts all three back", (await shapes()).filter((s) => three.some((t) => t.id === s.id)).length === 3);
await page.keyboard.press("Escape");
await wait(300);
await page.mouse.move(A.x + 400, A.y + 300);
await typeCmd("overkill");
check("OVERKILL typed opens the same window", await page.isVisible("[data-overkill] .dialog"));
await page.keyboard.press("Escape");
await wait(300);
check("Esc closes it", !(await page.isVisible("[data-overkill] .dialog")));
check("no page errors", errors.length === 0, errors.join("; "));
console.log(failures ? `${failures} failed` : "all passed");
await browser.close();
process.exit(failures ? 1 : 0);
