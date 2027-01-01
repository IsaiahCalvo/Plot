// Two AutoCAD commands on the floor plan (Autodesk Help):
//  - ALIGN (AL): pick, then first source and destination points (move), second pair (turn), and
//    "Scale objects based on alignment points?" (the Scale toggle). Enter after the first pair only moves.
//  - SPLINE (SPL): Fit points (through each click) or CV (pulled toward each), Enter finishes,
//    the first point again closes it.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/align-spline-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "align-spline-shots"] = process.argv.slice(2);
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
const ang = (g) => Math.atan2(g.b.yIn - g.a.yIn, g.b.xIn - g.a.xIn);
const draw = async (kind, pts) => {
  await page.mouse.move(pts[0].x + 400, pts[0].y + 300);
  await typeCmd(kind);
  for (const p of pts) { await page.mouse.click(p.x, p.y); await wait(150); }
  await wait(250);
  await page.keyboard.press("Escape");
  await wait(500);
};
const undoLabel = () => page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"));
const ids = async () => new Set((await shapes()).map((s) => s.id));
const fresh = async (before) => (await shapes()).filter((s) => !before.has(s.id));
const byId = async (id) => (await shapes()).find((s) => s.id === id);
const A = { x: vp.x + vp.width * 0.12, y: vp.y + vp.height * 0.22 };

// ---- ALIGN ----
let before = await ids();
await draw("l", [A, { x: A.x + 100, y: A.y }]);
const [line] = await fresh(before);
check("a Line 100 px long is drawn", line?.geom.kind === "line");
const k = (line.geom.b.xIn - line.geom.a.xIn) / 100;
await page.mouse.click(A.x + 50, A.y);
await wait(300);
await page.mouse.move(A.x + 400, A.y + 300);
await typeCmd("al");
check("AL with a pick asks for the first source point, edges still offered", (await tool()) === "align" && /first source point/i.test(await promptText()) && (await page.isVisible("[data-edit-align]")), await promptText());
await page.mouse.click(A.x, A.y);
await wait(250);
check("then the first destination point, and the Scale choice shows", /first destination/i.test(await promptText()) && (await page.isVisible('[data-edit-mode="alignscale"][data-mode-value="no"][aria-pressed="true"]')), await promptText());
const D = { x: A.x + 200, y: A.y + 150 };
await page.mouse.click(D.x, D.y);
await wait(250);
check("then the second source point, or Enter to just move", /second source point/i.test(await promptText()), await promptText());
await page.mouse.click(A.x + 100, A.y);
await wait(250);
await page.mouse.move(D.x + 40, D.y - 100, { steps: 5 });
await page.mouse.move(D.x, D.y - 160, { steps: 5 });
await wait(250);
const ghost = await page.evaluate(() => document.querySelector("[data-edit-overlay] .edit-ghost path")?.getAttribute("d") ?? "");
check("the Line shows where it will land", ghost.length > 0, ghost.slice(0, 50));
await page.screenshot({ path: path.join(out, "align-preview.png") });
await page.mouse.click(D.x, D.y - 160);
await wait(700);
const turned = await byId(line.id);
const startOk = Math.abs(turned.geom.a.xIn - (line.geom.a.xIn + 200 * k)) < 0.05 && Math.abs(turned.geom.a.yIn - (line.geom.a.yIn + 150 * k)) < 0.05;
check("No scale: it moves to the first point and turns to point up, same length", startOk && Math.abs(len(turned.geom) - len(line.geom)) < 1e-6 && Math.abs(ang(turned.geom) + Math.PI / 2) < 0.03, `len ${len(turned.geom).toFixed(3)} vs ${len(line.geom).toFixed(3)}, angle ${ang(turned.geom).toFixed(3)}`);
check("Align hands back to Select, one undo step", (await tool()) === "select" && /^Undo /.test(await undoLabel() ?? ""), `${await tool()} ${await undoLabel()}`);
await page.keyboard.press("Control+z");
await wait(600);
check("Ctrl+Z puts it back", JSON.stringify((await byId(line.id)).geom) === JSON.stringify(line.geom));

// With Scale on.
await page.mouse.click(A.x + 50, A.y);
await wait(300);
await page.mouse.move(A.x + 400, A.y + 300);
await typeCmd("al");
await page.mouse.click(A.x, A.y);
await wait(200);
await page.keyboard.press("s");
await wait(200);
check("S flips Scale to Yes", await page.isVisible('[data-edit-mode="alignscale"][data-mode-value="yes"][aria-pressed="true"]'));
await page.mouse.click(D.x, D.y);
await wait(200);
await page.mouse.click(A.x + 100, A.y);
await wait(200);
await page.mouse.click(D.x, D.y - 160);
await wait(700);
const grown = await byId(line.id);
check("Scale on: it grows to the destination points' distance (1.6 times)", Math.abs(len(grown.geom) / len(line.geom) - 1.6) < 0.03, (len(grown.geom) / len(line.geom)).toFixed(3));
await page.keyboard.press("Control+z");
await wait(600);

// One pair and Enter: just a move.
await page.mouse.click(A.x + 50, A.y);
await wait(300);
await page.mouse.move(A.x + 400, A.y + 300);
await typeCmd("al");
await page.mouse.click(A.x, A.y);
await wait(200);
await page.mouse.click(A.x + 40, A.y + 60);
await wait(200);
await page.keyboard.press("Enter");
await wait(700);
const moved = await byId(line.id);
check("one pair then Enter only moves it", Math.abs((moved.geom.a.yIn - line.geom.a.yIn) / k - 60) < 6 && Math.abs(ang(moved.geom) - ang(line.geom)) < 1e-6 && Math.abs(len(moved.geom) - len(line.geom)) < 1e-6, `${((moved.geom.a.yIn - line.geom.a.yIn) / k).toFixed(1)} px down`);
await page.keyboard.press("Control+z");
await wait(600);
check("and Ctrl+Z puts it back", JSON.stringify((await byId(line.id)).geom) === JSON.stringify(line.geom));
await page.keyboard.press("Escape");
await wait(300);

// ---- SPLINE ----
const S = { x: A.x + 40, y: A.y + 280 };
const fitPts = [S, { x: S.x + 80, y: S.y - 60 }, { x: S.x + 160, y: S.y }, { x: S.x + 240, y: S.y - 60 }];
await page.mouse.move(S.x + 400, S.y + 100);
await typeCmd("spl");
check("SPL arms Spline and asks for the first fit point, Fit and Chord on", (await tool()) === "spline" && /first fit point/i.test(await promptText()) && await page.isVisible('[data-spline-method="fit"][aria-pressed="true"]') && await page.isVisible('[data-spline-knots="chord"][aria-pressed="true"]'), await promptText());
before = await ids();
for (const p of fitPts) { await page.mouse.click(p.x, p.y); await wait(150); }
await page.mouse.move(S.x + 300, S.y - 20, { steps: 4 });
await wait(200);
await page.screenshot({ path: path.join(out, "spline-fit-preview.png") });
await page.keyboard.press("Enter");
await wait(700);
const [fit] = await fresh(before);
const toIn = (p) => ({ xIn: line.geom.a.xIn + (p.x - A.x) * k, yIn: line.geom.a.yIn + (p.y - A.y) * k });
const anchors = fit ? [fit.geom.cubics[0].p0, ...fit.geom.cubics.map((c) => c.p1)] : [];
const through = fit && anchors.length === 4 && anchors.every((a, i) => Math.hypot(a.xIn - toIn(fitPts[i]).xIn, a.yIn - toIn(fitPts[i]).yIn) / k < 6); // a click may land on an object snap
const gaps = anchors.map((a, i) => (Math.hypot(a.xIn - toIn(fitPts[i]).xIn, a.yIn - toIn(fitPts[i]).yIn) / k).toFixed(1));
check("Enter keeps a curve through each of the four fit points", fit?.geom.kind === "curve" && through, fit ? `${fit.geom.kind} ${anchors.length} anchors, px off ${gaps.join(",")}` : "none");
check("one undo step, named Draw Spline", (await undoLabel()) === "Undo Draw Spline", await undoLabel());

// CV, closed by clicking the first point.
const C0 = { x: S.x + 360, y: S.y - 40 };
const cvPts = [C0, { x: C0.x + 90, y: C0.y - 60 }, { x: C0.x + 180, y: C0.y }, { x: C0.x + 90, y: C0.y + 60 }];
if ((await tool()) !== "spline") { await page.mouse.move(S.x + 400, S.y + 100); await typeCmd("spl"); }
await page.click('[data-spline-method="cv"]');
await wait(200);
check("CV asks for control vertices and hides Knots", /control vertex/i.test(await promptText()) && !(await page.isVisible("[data-spline-knots]")), await promptText());
before = await ids();
for (const p of cvPts) { await page.mouse.click(p.x, p.y); await wait(150); }
await page.mouse.move(C0.x + 5, C0.y + 5, { steps: 4 });
await wait(200);
check("CV shows its control frame", (await page.evaluate(() => document.querySelectorAll("[data-draw-overlay] .spline-frame").length)) > 0);
await page.screenshot({ path: path.join(out, "spline-cv-preview.png") });
await page.mouse.click(C0.x, C0.y);
await wait(700);
const [cv] = await fresh(before);
const ends = cv ? [cv.geom.cubics[0].p0, cv.geom.cubics.at(-1).p1] : [];
const v1 = toIn(cvPts[1]);
const top = cv ? Math.min(...cv.geom.cubics.flatMap((c) => [c.p0.yIn, c.p1.yIn])) : 0;
check("the first point again closes it: a loop that does not pass through its vertices", cv?.geom.kind === "curve" && cv.geom.cubics.length === 4 && Math.hypot(ends[0].xIn - ends[1].xIn, ends[0].yIn - ends[1].yIn) < 1e-6 && top > v1.yIn + 0.01, cv ? `${cv.geom.cubics.length} pieces` : "none");
await page.screenshot({ path: path.join(out, "spline-done.png") });
await page.click('[data-spline-method="fit"]').catch(() => {});
await page.keyboard.press("Escape");
await wait(300);
check("no page errors", errors.length === 0, errors.join("; "));
console.log(failures ? `${failures} failed` : "all passed");
await browser.close();
process.exit(failures ? 1 : 0);
