// Two more AutoCAD habits on the floor plan (Autodesk Help):
//  - ZOOM Window (ZW): "Zooms to display an area specified by a rectangular window."
//  - Grip copies: "Enter c (Copy) or press and hold the Ctrl key while you stretch, move, rotate, or scale";
//    "Multiple copies continue being made until you turn off grips"; Ctrl after the first keeps its offset.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/grip-copy-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "grip-copy-shots"] = process.argv.slice(2);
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


const focusNow = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus);
const pct = (t) => Number(String(t).replace("%", ""));

// ---- ZOOM Window, clicks ----
const z0 = await zoomNow();
await page.mouse.move(vp.x + vp.width / 2, vp.y + vp.height / 2);
await typeCmd("zw");
check("ZW arms Zoom window", (await tool()) === "zoomwindow", await tool());
check("it asks for the first corner", /first corner/i.test(await promptText()), await promptText());
const c1 = { x: vp.x + vp.width * 0.3, y: vp.y + vp.height * 0.3 }, c2 = { x: vp.x + vp.width * 0.7, y: vp.y + vp.height * 0.7 };
await page.mouse.click(c1.x, c1.y);
await wait(150);
await page.mouse.move(c2.x, c2.y, { steps: 6 });
await wait(200);
check("it asks for the opposite corner and draws the window", /opposite corner/i.test(await promptText()) && (await page.evaluate(() => document.querySelectorAll("[data-edit-overlay] .edit-marquee").length)) === 1, await promptText());
await page.screenshot({ path: path.join(out, "zoom-window-box.png") });
await page.mouse.click(c2.x, c2.y);
await wait(700);
const z1 = await zoomNow();
// The window is 40% of the view each way, so it fills the view at 2.5 times.
check("the framed area fills the view (2.5 times)", Math.abs(pct(z1) / pct(z0) - 2.5) < 0.15, `${z0} -> ${z1}`);
check("the desk is back on Select, still in the viewport", (await tool()) === "select" && (await focusNow()) === "viewport", `${await tool()} ${await focusNow()}`);
await page.screenshot({ path: path.join(out, "zoom-window-done.png") });
await typeCmd("zp");
check("ZP goes back to the view before it", (await zoomNow()) === z0, `${await zoomNow()} (want ${z0})`);

// ---- ZOOM Window, a drag, from the zoom menu ----
await page.click("[data-zoom-readout]");
await wait(300);
await page.click("[data-zoom-window]");
await wait(400);
check("Zoom window in the zoom menu arms it", (await tool()) === "zoomwindow", await tool());
await page.mouse.move(c1.x, c1.y);
await page.mouse.down();
await page.mouse.move(c2.x, c2.y, { steps: 8 });
await page.mouse.up();
await wait(700);
check("a drag frames it too", Math.abs(pct(await zoomNow()) / pct(z0) - 2.5) < 0.15 && (await tool()) === "select", await zoomNow());
await typeCmd("zp");
await wait(300);
// Two clicks on one spot do not zoom.
await typeCmd("zw");
await page.mouse.click(c1.x, c1.y);
await wait(100);
await page.mouse.click(c1.x + 1, c1.y + 1);
await wait(400);
check("two clicks on one spot do not zoom, it waits again", (await zoomNow()) === z0 && (await tool()) === "zoomwindow", `${await zoomNow()} ${await tool()}`);
await page.keyboard.press("Escape");
await wait(300);
check("Esc leaves Zoom window", (await tool()) === "select", await tool());
// On the paper, out of the viewport.
await page.keyboard.press("Escape");
await wait(400);
const desk = await page.locator("[data-desk]").boundingBox();
const p0 = await zoomNow();
await typeCmd("zw");
const e1 = { x: desk.x + desk.width * 0.3, y: desk.y + desk.height * 0.3 }, e2 = { x: desk.x + desk.width * 0.7, y: desk.y + desk.height * 0.7 };
await page.mouse.move(e1.x, e1.y);
await page.mouse.down();
await page.mouse.move(e2.x, e2.y, { steps: 8 });
await page.mouse.up();
await wait(700);
check("on the paper it frames the area too", (await focusNow()) === "sheet" && Math.abs(pct(await zoomNow()) / pct(p0) - 2.5) < 0.2, `${await focusNow()} ${p0} -> ${await zoomNow()}`);
await typeCmd("zp");
check("ZP on the paper goes back", (await zoomNow()) === p0, await zoomNow());

// ---- Grip copies ----
await inViewport();
const L = { x: bare.x + 150, y: bare.y - 220 };
const n0 = (await shapes()).length;
await page.mouse.move(L.x + 300, L.y);
await typeCmd("l");
await page.mouse.click(L.x, L.y);
await wait(150);
await page.mouse.click(L.x + 120, L.y);
await wait(300);
await page.keyboard.press("Escape");
await wait(500);
const line0 = (await shapes(n0 + 1)).at(-1);
check("a Line is drawn", line0?.geom.kind === "line", line0?.geom.kind);
const g0 = line0.geom;
const grab = async (spaces) => {
  await page.mouse.click(L.x + 60, L.y);
  await wait(300);
  await page.mouse.move(L.x + 120, L.y);
  await page.mouse.down();
  await page.mouse.move(L.x + 123, L.y + 2, { steps: 2 });
  for (let i = 0; i < spaces; i++) { await page.keyboard.press("Space"); await wait(200); }
  await page.mouse.move(L.x + 120, L.y);
  await page.mouse.up();
  await wait(250);
};
// Move, C, then three copies: the third with Ctrl near twice the first offset.
await grab(1);
check("Space takes the grip to Move", (await tool()) === "move", await tool());
await page.keyboard.press("c");
await wait(200);
check("C turns on copies and the prompt says so", /move copy/i.test(await promptText()), await promptText());
await page.mouse.move(L.x + 120, L.y + 40, { steps: 4 });
await page.mouse.click(L.x + 120, L.y + 40);
await wait(700);
let now = await shapes(n0 + 2);
const copy1 = now.at(-1);
check("a click leaves a copy and the Line stays", now.length === n0 + 2 && JSON.stringify(now.find((s) => s.id === line0.id)?.geom) === JSON.stringify(g0), `${now.length - n0} shapes`);
const step = { dx: copy1.geom.a.xIn - g0.a.xIn, dy: copy1.geom.a.yIn - g0.a.yIn };
check("still in Move copy, waiting for the next", (await tool()) === "move" && /ctrl keeps the spacing/i.test(await promptText()), await promptText());
await page.keyboard.down("Control");
await page.mouse.move(L.x + 124, L.y + 77, { steps: 4 });
await page.mouse.click(L.x + 124, L.y + 77);
await page.keyboard.up("Control");
await wait(700);
now = await shapes(n0 + 3);
const copy2 = now.at(-1);
const d2 = { dx: copy2.geom.a.xIn - g0.a.xIn, dy: copy2.geom.a.yIn - g0.a.yIn };
// The first copy may land on an object snap, so the check is that the next is a whole number of steps out.
const k2 = Math.round(d2.dy / step.dy);
check("Ctrl puts the next copy a whole number of first offsets out", k2 >= 2 && Math.abs(d2.dx - k2 * step.dx) < 1e-6 && Math.abs(d2.dy - k2 * step.dy) < 1e-6, `step ${step.dx.toFixed(3)},${step.dy.toFixed(3)} second ${d2.dx.toFixed(3)},${d2.dy.toFixed(3)}`);
await page.screenshot({ path: path.join(out, "grip-copies.png") });
await page.keyboard.press("Enter");
await wait(400);
check("Enter ends it, back on Select", (await tool()) === "select", await tool());
check("each copy is its own undo step", (await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"))) === "Undo Copied" || /copy|copied/i.test(await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "")), await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label")));
for (let i = 0; i < 2; i++) { await page.keyboard.press("Control+z"); await wait(500); }
check("two Ctrl+Z take both copies away", (await shapes()).length === n0 + 1);

// Rotate with Ctrl held on the click: one turned copy, the Line stays.
await page.keyboard.press("Escape");
await wait(200);
await grab(2);
check("two Spaces reach Rotate", (await tool()) === "rotate", await tool());
await page.keyboard.down("Control");
await page.mouse.move(L.x + 120, L.y - 60, { steps: 4 });
await page.mouse.click(L.x + 120, L.y - 60);
await page.keyboard.up("Control");
await wait(700);
now = await shapes(n0 + 2);
const turned = now.at(-1)?.geom;
const len = (g) => Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn);
const turnDeg = turned ? Math.abs((Math.atan2(turned.a.yIn - turned.b.yIn, turned.a.xIn - turned.b.xIn) - Math.atan2(g0.a.yIn - g0.b.yIn, g0.a.xIn - g0.b.xIn)) * 180 / Math.PI) : 0;
check("Ctrl+click in Rotate leaves a copy turned about the grip and keeps the Line", now.length === n0 + 2 && JSON.stringify(now.find((s) => s.id === line0.id)?.geom) === JSON.stringify(g0) && turned && Math.abs(len(turned) - len(g0)) < 1e-6 && JSON.stringify(turned.b) === JSON.stringify(g0.b) && Math.abs(turnDeg - 90) < 8, turned ? `turned ${turnDeg.toFixed(1)} deg` : "none");
await page.keyboard.press("Escape");
await wait(300);
await page.keyboard.press("Control+z");
await wait(500);

// Stretch with C: a new Line from the same far end, the old one kept.
await page.keyboard.press("Escape");
await wait(200);
await grab(5);
check("five Spaces reach Stretch", (await tool()) === "stretch", await tool());
await page.keyboard.press("c");
await wait(150);
await page.mouse.move(L.x + 160, L.y + 50, { steps: 4 });
await page.mouse.click(L.x + 160, L.y + 50);
await wait(700);
now = await shapes(n0 + 2);
const st = now.at(-1)?.geom;
check("Stretch copy runs a new Line from the same far end and keeps the old", now.length === n0 + 2 && st && JSON.stringify(st.a) === JSON.stringify(g0.a) && Math.abs(st.b.xIn - g0.b.xIn) > 1e-3 && JSON.stringify(now.find((s) => s.id === line0.id)?.geom) === JSON.stringify(g0));
await page.keyboard.press("Escape");
await wait(300);
check("no page errors", errors.length === 0, errors.join("; "));
console.log(failures ? `${failures} failed` : "all passed");
await browser.close();
process.exit(failures ? 1 : 0);
