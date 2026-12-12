// Typed points at a draw prompt, as AutoCAD's Dynamic Input reads a next point (Autodesk Help,
// "Coordinate Entry with Dynamic Input"): x,y and @x,y relative, distance<angle polar, # absolute.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/typed-coords-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "typed-coords-shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--disable-partial-raster"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (name, ok, detail = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`); };
const shapes = async () => {
  for (let i = 0; i < 24; i++) {
    const s = (await jobs(page))[SCHOOL]?.sections.flatMap((x) => x.sheets).find((x) => x.id === "B1")?.shapes;
    if (s) return s;
    await wait(250);
  }
  return [];
};
const typeCmd = async (word) => { await page.keyboard.type(word); await page.keyboard.press("Space"); await wait(450); };
const typeIn = async (text) => { await page.keyboard.type(text, { delay: 20 }); await page.keyboard.press("Enter"); await wait(400); };
const hint = () => page.evaluate(() => (window.__toasts ?? []).join(" | "));
await page.addInitScript(() => {
  window.__toasts = [];
  new MutationObserver(() => document.querySelectorAll(".toast, .desk-hint").forEach((t) => { const x = t.textContent.trim(); if (x && window.__toasts.at(-1) !== x) window.__toasts.push(x); })).observe(document, { subtree: true, childList: true, characterData: true });
});

await page.goto(`${base.replace(/\/$/, "")}/index.html?reset`, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await openSheetTab(page, "B1");
const vp = await page.locator("[data-viewport]").boundingBox();
await page.mouse.dblclick(vp.x + vp.width * 0.08, vp.y + vp.height * 0.9);
await wait(800);
const ids = async () => new Set((await shapes()).map((s) => s.id));
const fresh = async (before) => { for (let i = 0; i < 12; i++) { const f = (await shapes()).filter((s) => !before.has(s.id)); if (f.length) return f; await wait(250); } return []; };
const eq = (a, b) => Math.abs(a - b) < 1e-6;
const A = { x: vp.x + vp.width * 0.18, y: vp.y + vp.height * 0.2 };

// 1. Line, then @10,0: ten feet straight to the right.
let before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.mouse.click(A.x, A.y); await wait(200);
await page.mouse.move(A.x + 40, A.y + 60); await wait(150);
await typeIn("@10,0");
const [L1] = await fresh(before);
const len = L1 ? L1.geom.b.xIn - L1.geom.a.xIn : 0;
check("@10,0 ends the Line level, to the right", L1?.geom.kind === "line" && len > 0 && eq(L1.geom.b.yIn, L1.geom.a.yIn), JSON.stringify(L1?.geom));
await page.keyboard.press("Escape"); await wait(300);

// 2. Line, then 10<90 (no @: a next point is relative): the same length straight up the page.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.mouse.click(A.x + 60, A.y + 200); await wait(200);
await typeIn("10<90");
const [L2] = await fresh(before);
check("10<90 runs the same length straight up", L2 && eq(L2.geom.b.xIn, L2.geom.a.xIn) && eq(L2.geom.a.yIn - L2.geom.b.yIn, len), JSON.stringify(L2?.geom));
await page.keyboard.press("Escape"); await wait(300);

// 3. Polyline: @5,0 then @0,5 then Enter: an L with a square corner, the run kept going between.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("pl");
await page.mouse.click(A.x + 200, A.y + 200); await wait(200);
await typeIn("@5,0");
await typeIn("@0,5");
await page.screenshot({ path: path.join(out, "1-polyline.png") });
await page.keyboard.press("Enter"); await wait(500);
const [P1] = await fresh(before);
const pts = P1?.geom.points ?? [];
check("a Polyline takes each typed point and keeps going", P1?.geom.kind === "polyline" && pts.length === 3, String(pts.length));
check("its legs are half the Line and square: right, then up", pts.length === 3 && eq(pts[1].xIn - pts[0].xIn, len / 2) && eq(pts[1].yIn, pts[0].yIn) && eq(pts[2].xIn, pts[1].xIn) && eq(pts[1].yIn - pts[2].yIn, len / 2));
await page.keyboard.press("Escape"); await wait(300);

// 4. A typed length in a Polyline now runs from the last point and keeps the run.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("pl");
await page.mouse.click(A.x + 400, A.y + 200); await wait(200);
await page.mouse.move(A.x + 500, A.y + 201); await wait(150);
await typeIn("5");
await page.mouse.move(A.x + 470, A.y + 60, { steps: 6 }); await wait(150);
await typeIn("5");
await page.keyboard.press("Enter"); await wait(500);
const [P2] = await fresh(before);
check("typed lengths in a Polyline add corners from the last point", P2?.geom.kind === "polyline" && P2.geom.points.length === 3, String(P2?.geom.points?.length));
await page.keyboard.press("Escape"); await wait(300);

// 5. # asks for an absolute point: Plot has no fixed origin, so it says how to type one.
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.mouse.click(A.x + 600, A.y + 200); await wait(200);
before = await ids();
await page.evaluate(() => { window.__toasts = []; });
await page.evaluate(() => { window.__toasts = []; });
await typeIn("#3,4");
check("#3,4 places nothing and says to type from the last point", (await fresh(before)).length === 0 && /from the last one/.test(await hint()), await hint());
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(300);

// 6. Move: base on the first Line's start, then @0,5: up half its length, exactly.
const L1now = (await shapes()).find((x) => x.id === L1.id);
const aScreen = { x: A.x, y: A.y };
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("m");
await page.mouse.click(A.x + 30, A.y); await wait(250);
await page.keyboard.press("Enter"); await wait(300);
await page.mouse.move(aScreen.x + 2, aScreen.y + 2, { steps: 6 }); await wait(150);
await page.mouse.click(aScreen.x + 2, aScreen.y + 2); await wait(250);
await typeIn("@0,5");
await wait(300);
const L1moved = (await shapes()).find((x) => x.id === L1.id);
check("Move with @0,5 moves the Line straight up by half its length", L1moved && eq(L1moved.geom.a.xIn, L1now.geom.a.xIn) && eq(L1now.geom.a.yIn - L1moved.geom.a.yIn, len / 2), JSON.stringify(L1moved?.geom.a));
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(300);

// 7. FROM at a Line's first point: base on the second Line's top end, offset @5,0.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.evaluate(() => { window.__toasts = []; });
await typeCmd("from");
const top = L2.geom.b;
await page.mouse.move(A.x + 60, A.y + 200, { steps: 4 });
const L2px = await page.evaluate(([id]) => { const el = document.querySelector(`[data-shape-id="${id}"]`); const r = el?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y } : null; }, [L2.id]);
if (!L2px) { check("found the second Line on screen", false); }
const at = L2px ?? { x: A.x + 60, y: A.y + 200 };
await page.mouse.move(at.x + 1, at.y + 2, { steps: 6 }); await wait(150);
await page.mouse.click(at.x + 1, at.y + 2); await wait(250);
const fromSaid = await hint();
await typeIn("@5,0");
await page.mouse.click(A.x + 700, A.y + 380); await wait(300);
await page.keyboard.press("Escape"); await wait(400);
const [L6] = await fresh(before);
check("FROM asks for a base point, then the offset", /Base point/.test(fromSaid) && /Offset/.test(fromSaid), fromSaid);
check("the Line starts exactly 5 ft right of the base point", L6?.geom.kind === "line" && eq(L6.geom.a.xIn - top.xIn, len / 2) && eq(L6.geom.a.yIn, top.yIn), JSON.stringify(L6?.geom.a));

// 8. FROM with a bare distance: from L2's top end, 5 ft toward the pointer (straight up).
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await typeCmd("from");
await page.mouse.move(at.x + 1, at.y + 2, { steps: 6 }); await wait(150);
await page.mouse.click(at.x + 1, at.y + 2); await wait(250);
await page.mouse.move(at.x + 1, at.y - 150, { steps: 6 }); await wait(200);
await typeIn("5");
await page.mouse.click(at.x + 200, at.y - 180); await wait(300);
await page.keyboard.press("Escape"); await wait(400);
const [L7] = await fresh(before);
check("FROM with a bare 5 starts the Line exactly 5 ft from the base, toward the pointer (up)", L7?.geom.kind === "line" && eq(Math.hypot(L7.geom.a.xIn - top.xIn, L7.geom.a.yIn - top.yIn), len / 2) && top.yIn - L7.geom.a.yIn > len / 2 - 0.01, JSON.stringify({ L7: L7?.geom, top, len, n: (await fresh(before)).length }));

// 9. TT: a temporary track point in empty paper; the Line's first point lines up level with it.
const Q = { x: vp.x + vp.width * 0.62, y: vp.y + vp.height * 0.9 };
const tempAt = () => page.evaluate(() => { const d = document.querySelector("[data-track-temp]")?.getAttribute("d"); const m = d && /M\S+ (\S+) H\S+ M(\S+) /.exec(d); return m ? { xIn: Number(m[2]) / 96, yIn: Number(m[1]) / 96 } : null; });
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.evaluate(() => { window.__toasts = []; });
await typeCmd("tt");
await page.mouse.move(Q.x, Q.y, { steps: 4 });
await page.mouse.click(Q.x, Q.y); await wait(250);
const ttSaid = await hint();
const T = await tempAt();
await page.mouse.move(Q.x - 120, Q.y - 3, { steps: 8 }); await wait(250);
const ttTip = await page.evaluate(() => document.querySelector("[data-track-tip]")?.textContent ?? "");
await page.screenshot({ path: path.join(out, "9a.png") });
await page.mouse.click(Q.x - 160, Q.y - 3); await wait(250);
await page.mouse.click(Q.x - 260, Q.y - 140); await wait(300);
const [L8] = await fresh(before);
check("TT asks for its point and marks it with a +", /Temporary track point/.test(ttSaid) && T !== null, `${ttSaid} | ${JSON.stringify(T)}`);
check("the guide from the temporary point is named so", /Temporary point/.test(ttTip), ttTip);
check("the Line's first point sits level with the temporary point", L8?.geom.kind === "line" && T && Math.abs(L8.geom.a.yIn - T.yIn) < 1e-3 && L8.geom.a.xIn < T.xIn, JSON.stringify({ a: L8?.geom.a, T }));
await page.keyboard.press("Escape"); await wait(400);

// 10. Moving back over the + removes the temporary point.
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await typeCmd("tt");
await page.mouse.click(Q.x, Q.y); await wait(250);
const placedMarks = await page.locator("[data-track-temp]").count();
await page.mouse.move(Q.x - 80, Q.y - 60, { steps: 6 }); await wait(150);
const awayMarks = await page.locator("[data-track-temp]").count();
await page.mouse.move(Q.x, Q.y, { steps: 6 }); await wait(200);
const backMarks = await page.locator("[data-track-temp]").count();
check("moving back over the + removes the temporary point", placedMarks === 1 && awayMarks === 1 && backMarks === 0, `${placedMarks}, ${awayMarks}, then ${backMarks}`);
await page.keyboard.press("Escape"); await wait(300);

// 11. .X at the first point (typed on the command line): X from L2's top end, Y from the TT spot.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.evaluate(() => { window.__toasts = []; });
await typeCmd(".x");
await page.mouse.move(at.x + 1, at.y + 2, { steps: 6 }); await wait(150);
await page.mouse.click(at.x + 1, at.y + 2); await wait(250);
await page.mouse.move(Q.x, Q.y, { steps: 6 }); await wait(150);
await page.mouse.click(Q.x, Q.y); await wait(250);
const filterSaid = await hint();
await page.mouse.click(Q.x - 300, Q.y - 200); await wait(300);
const [L9] = await fresh(before);
check(".X asks for the X point, then the Y point", /\.X of/.test(filterSaid) && /need Y/.test(filterSaid), filterSaid);
check("the Line starts at L2's X and the second click's Y", L9?.geom.kind === "line" && T && eq(L9.geom.a.xIn, top.xIn) && Math.abs(L9.geom.a.yIn - T.yIn) < 1e-3, JSON.stringify({ a: L9?.geom.a, top, T }));
await page.keyboard.press("Escape"); await wait(400);

// 12. .Y typed in the Distance field for the second point: Y from L2's top, X from the TT spot.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.mouse.click(Q.x - 300, Q.y - 60); await wait(250);
await page.mouse.move(Q.x - 250, Q.y - 80, { steps: 4 }); await wait(150);
await typeIn(".y");
await page.mouse.move(at.x + 1, at.y + 2, { steps: 6 }); await wait(150);
await page.mouse.click(at.x + 1, at.y + 2); await wait(250);
await page.mouse.move(Q.x, Q.y, { steps: 6 }); await wait(150);
await page.mouse.click(Q.x, Q.y); await wait(300);
const [L10] = await fresh(before);
check(".Y in the Distance field ends the Line at the TT spot's X and L2's Y", L10?.geom.kind === "line" && T && eq(L10.geom.b.yIn, top.yIn) && Math.abs(L10.geom.b.xIn - T.xIn) < 1e-3, JSON.stringify({ b: L10?.geom.b, top, T }));
await page.keyboard.press("Escape"); await wait(400);

// 13. .X in Move's second point: L10's start goes to L2's X and the TT spot's Y.
const a10 = { x: Q.x - 300, y: Q.y - 60 };
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("m");
await page.mouse.click((a10.x + Q.x) / 2, (a10.y + at.y + 2) / 2); await wait(200);
await page.keyboard.press("Enter"); await wait(300);
await page.mouse.move(a10.x, a10.y, { steps: 4 }); await wait(150);
await page.mouse.click(a10.x, a10.y); await wait(250);
await typeIn(".x");
await page.mouse.move(at.x + 1, at.y + 2, { steps: 6 }); await wait(150);
await page.mouse.click(at.x + 1, at.y + 2); await wait(250);
await page.mouse.move(Q.x, Q.y, { steps: 6 }); await wait(150);
await page.mouse.click(Q.x, Q.y); await wait(400);
const L10moved = (await shapes()).find((x) => x.id === L10?.id);
check(".X in Move takes X from one click and Y from the next", L10moved && T && eq(L10moved.geom.a.xIn, top.xIn) && Math.abs(L10moved.geom.a.yIn - T.yIn) < 1e-3, JSON.stringify({ a: L10moved?.geom.a, top, T }));
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(300);

// 14. TK at a Line's first point: from L2's top, 5 ft right, 5 ft down, Enter.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.evaluate(() => { window.__toasts = []; });
await typeCmd("tk");
await page.mouse.move(at.x + 1, at.y + 2, { steps: 6 }); await wait(150);
await page.mouse.click(at.x + 1, at.y + 2); await wait(250);
await page.mouse.move(at.x + 150, at.y + 4, { steps: 6 }); await wait(150);
await typeIn("5");
await page.mouse.move(at.x + 60, at.y + 150, { steps: 6 }); await wait(150);
await typeIn("5");
const tkMarks = await page.locator("[data-tracking-point]").count();
await page.keyboard.press("Enter"); await wait(300);
const tkSaid = await hint();
await page.mouse.click(Q.x - 300, Q.y - 120); await wait(300);
const [L11] = await fresh(before);
check("TK asks for the first tracking point, then the next ones", /First tracking point/.test(tkSaid) && /Next point/.test(tkSaid) && tkMarks === 3, `${tkSaid} | marks ${tkMarks}`);
check("Enter ends tracking: the Line starts 5 ft right and 5 ft down from L2's top", L11?.geom.kind === "line" && eq(L11.geom.a.xIn - top.xIn, len / 2) && eq(L11.geom.a.yIn - top.yIn, len / 2), JSON.stringify({ a: L11?.geom.a, top }));
await page.keyboard.press("Escape"); await wait(400);

// 15. TK in Move's second point: L11's end goes to 5 ft right of L2's top.
const b11 = { x: Q.x - 300, y: Q.y - 120 };
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("m");
await page.mouse.click(b11.x, b11.y); await wait(200);
await page.keyboard.press("Enter"); await wait(300);
await page.mouse.move(b11.x, b11.y, { steps: 4 }); await wait(150);
await page.mouse.click(b11.x, b11.y); await wait(250);
await typeCmd("tk");
await page.mouse.move(at.x + 1, at.y + 2, { steps: 6 }); await wait(150);
await page.mouse.click(at.x + 1, at.y + 2); await wait(250);
await page.mouse.move(at.x + 150, at.y + 4, { steps: 6 }); await wait(150);
await typeIn("5");
await page.keyboard.press("Enter"); await wait(400);
const L11moved = (await shapes()).find((x) => x.id === L11?.id);
check("TK in Move puts the base point 5 ft right of L2's top", L11moved && eq(L11moved.geom.b.xIn - top.xIn, len / 2) && eq(L11moved.geom.b.yIn, top.yIn), JSON.stringify({ b: L11moved?.geom.b, top }));
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(300);

check("no page errors", errors.length === 0, errors.join(" | "));
console.log(failures === 0 ? "all passed" : `${failures} failed`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
