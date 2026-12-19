// AutoCAD's single object snaps (Autodesk Help, "Object Snaps (Command Modifier)"): typed (END, MID,
// NON...) or picked from Shift+right-click at a point prompt, for the next point only.
//   npm run site:build && (cd dist-site && python3 -m http.server 8822) &
//   node scripts/snap-override-walk.mjs [base url] [shots dir]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8822", out = "snap-override-shots"] = process.argv.slice(2);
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
await page.addInitScript(() => {
  window.__toasts = [];
  new MutationObserver(() => document.querySelectorAll(".toast, .desk-hint").forEach((t) => { const x = t.textContent.trim(); if (x && window.__toasts.at(-1) !== x) window.__toasts.push(x); })).observe(document, { subtree: true, childList: true, characterData: true });
});
const said = () => page.evaluate(() => window.__toasts.splice(0).join(" | "));
const typeCmd = async (word) => { await page.keyboard.type(word); await page.keyboard.press("Space"); await wait(450); };
const tool = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);
const glyph = () => page.evaluate(() => [...document.querySelectorAll(".snap-glyph[data-snap-kind]")].find((n) => n.getBoundingClientRect().width > 0)?.getAttribute("data-snap-kind") ?? "none");
const glide = async (to, steps = 8) => { await page.mouse.move(to.x, to.y, { steps }); await wait(150); };

await page.goto(`${base.replace(/\/$/, "")}/index.html?reset`, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await openSheetTab(page, "B1");
const vp = await page.locator("[data-viewport]").boundingBox();
await page.mouse.dblclick(vp.x + vp.width * 0.08, vp.y + vp.height * 0.9);
await wait(800);
const ids = async () => new Set((await shapes()).map((s) => s.id));
const fresh = async (before) => (await shapes()).filter((s) => !before.has(s.id));
const same = (p, q) => Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) < 1e-6;

const A = { x: vp.x + vp.width * 0.2, y: vp.y + vp.height * 0.2 };
const B = { x: A.x + 200, y: A.y };
let before = await ids();
await page.mouse.move(A.x + 300, A.y + 300);
await typeCmd("l");
await page.mouse.click(A.x, A.y); await wait(150);
await page.mouse.click(B.x, B.y); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
const [L1] = await fresh(before);
check("a Line is drawn", L1?.geom.kind === "line");
const mid = { xIn: (L1.geom.a.xIn + L1.geom.b.xIn) / 2, yIn: (L1.geom.a.yIn + L1.geom.b.yIn) / 2 };

// 1. MID typed at the Line's first point.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 250);
await typeCmd("l");
await said();
await typeCmd("mid");
check("MID at a point prompt arms Midpoint for the next point", /Midpoint for the next point/.test(await said()));
check("and the Line command is still asking", (await tool()) === "line");
await glide({ x: B.x - 4, y: B.y + 3 });
check("by the end, with MID armed, only Midpoint counts: no Endpoint mark", (await glyph()) !== "endpoint", await glyph());
await page.mouse.click(B.x - 4, B.y + 3); await wait(250);
check("a click with no Midpoint in reach is refused and says so", /No Midpoint here/.test(await said()));
await glide({ x: A.x + 104, y: A.y + 3 });
check("near the middle, the Midpoint mark shows", (await glyph()) === "midpoint", await glyph());
await page.mouse.click(A.x + 104, A.y + 3); await wait(200);
await glide({ x: B.x - 3, y: B.y + 2 });
check("the next point is back on the running snaps (Endpoint shows)", (await glyph()) === "endpoint", await glyph());
await page.mouse.click(A.x + 100, A.y + 140); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
const [L2] = await fresh(before);
check("the new Line starts exactly at the first Line's midpoint", L2 && same(L2.geom.a, mid));

// 2. Space repeats Line, not the single snap.
await page.mouse.move(A.x + 400, A.y + 300);
await page.keyboard.press("Space"); await wait(400);
check("Space after it repeats Line", (await tool()) === "line", await tool());
await page.keyboard.press("Escape"); await wait(300);

// 3. Shift+right-click: the Object Snap menu.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 250);
await typeCmd("l");
await page.keyboard.down("Shift");
await page.mouse.click(A.x + 60, A.y + 90, { button: "right" });
await page.keyboard.up("Shift");
await wait(300);
const menuRows = await page.evaluate(() => [...document.querySelectorAll(".canvas-menu [role=menuitem], .canvas-menu button")].map((b) => b.textContent.trim()).filter(Boolean));
check("Shift+right-click at a point prompt opens the Object Snap menu", menuRows.some((t) => t.startsWith("Endpoint")) && menuRows.some((t) => t.startsWith("None")), menuRows.join(", "));
await page.screenshot({ path: path.join(out, "1-osnap-menu.png") });
await page.locator(".canvas-menu button", { hasText: "Endpoint" }).first().click(); await wait(300);
check("picking Endpoint arms it", /Endpoint for the next point/.test(await said()));
await glide({ x: A.x + 5, y: A.y + 4 });
await page.mouse.click(A.x + 5, A.y + 4); await wait(200);
await page.mouse.click(A.x - 60, A.y + 140); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
const [L3] = await fresh(before);
check("the Line starts exactly on the first Line's end", L3 && same(L3.geom.a, L1.geom.a));

// 4. NON: no snap for this point, though the end is right there.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 250);
await typeCmd("l");
await typeCmd("non");
check("NON says no snap for the next point", /No snap for the next point/.test(await said()));
await glide({ x: B.x + 3, y: B.y + 2 });
check("with NON, no mark shows by the end", (await glyph()) === "none", await glyph());
await page.mouse.click(B.x + 3, B.y + 2); await wait(200);
await page.mouse.click(B.x + 80, B.y + 150); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
const [L4] = await fresh(before);
check("the point lands where clicked, not on the end", L4 && !same(L4.geom.a, L1.geom.b));

// 5. Escape drops an armed snap.
await page.mouse.move(A.x + 300, A.y + 250);
await typeCmd("l");
await typeCmd("mid");
await page.keyboard.press("Escape"); await wait(300);
await typeCmd("l");
await glide({ x: B.x - 3, y: B.y + 2 });
check("after Escape, the next Line has the running snaps again", (await glyph()) === "endpoint", await glyph());
await page.keyboard.press("Escape"); await wait(300);

// 6. At no point prompt, a snap name says why not.
await page.keyboard.press("Escape"); await wait(200);
await said();
await page.mouse.move(A.x + 300, A.y + 250);
await typeCmd("end");
check("END with no command asking for a point says snaps need a point prompt", /only while a command asks for a point/.test(await said()));

// 7. In Move: END for the base point refuses a click away from any end.
await typeCmd("m");
await page.mouse.click(A.x + 140, A.y); await wait(250);
await page.keyboard.press("Enter"); await wait(300);
const moveTool = await tool();
await typeCmd("end");
const armed = await said();
await page.mouse.click(A.x + 120, A.y + 200); await wait(250);

check("in Move, END arms for the base point", /Endpoint for the next point/.test(armed), armed);
check("and refuses a base point with no end in reach", moveTool === "move" && /No Endpoint here/.test(await said()), moveTool);
await glide({ x: B.x + 3, y: B.y - 2 });
await page.mouse.click(B.x + 3, B.y - 2); await wait(250);
await glide({ x: B.x + 60, y: B.y + 140 });
const ghost = await page.evaluate(() => document.querySelectorAll("[data-edit-overlay] *").length);
check("a click by the end is taken as the base point (the move follows the pointer)", ghost > 0, String(ghost));
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(400);

// 8. M2P in Line (a press tool): two clicks on the first Line's ends make the start its midpoint.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 250);
await typeCmd("l");
await said();
await typeCmd("m2p");
check("M2P asks for the first point of mid", /First point of mid/.test(await said()));
await glide({ x: A.x + 2, y: A.y + 3 });
await page.mouse.click(A.x + 2, A.y + 3); await wait(200);
check("then for the second", /Second point of mid/.test(await said()));
await glide({ x: B.x - 2, y: B.y + 3 });
await page.mouse.click(B.x - 2, B.y + 3); await wait(200);
await page.mouse.click(A.x + 50, A.y + 260); await wait(250);
await page.keyboard.press("Escape"); await wait(500);
const [L5] = await fresh(before);
check("the Line starts exactly midway between the two ends", L5?.geom.kind === "line" && same(L5.geom.a, mid), JSON.stringify(L5?.geom.a));

// 9. M2P in Polyline (a click-per-point tool), for its second corner, picked from Shift+right-click.
before = await ids();
await page.mouse.move(A.x + 300, A.y + 250);
await typeCmd("pl");
await page.mouse.click(A.x - 80, A.y + 200); await wait(200);
await page.keyboard.down("Shift");
await page.mouse.click(A.x - 40, A.y + 230, { button: "right" });
await page.keyboard.up("Shift");
await wait(300);
const first = await page.evaluate(() => document.querySelector(".canvas-menu button")?.textContent.trim() ?? "");
const rowsNow = await page.evaluate(() => [...document.querySelectorAll(".canvas-menu button")].map((b) => b.textContent.trim()));
check("the Object Snap menu leads with Temporary track point, From, then Mid Between 2 Points", first.startsWith("Temporary track point") && (rowsNow[1] ?? "").startsWith("From") && (rowsNow[2] ?? "").startsWith("Mid Between 2 Points"), rowsNow.slice(0, 3).join(", "));
await page.locator(".canvas-menu button", { hasText: "Mid Between 2 Points" }).first().click(); await wait(300);
await glide({ x: A.x + 2, y: A.y + 3 });
await page.mouse.click(A.x + 2, A.y + 3); await wait(200);
await glide({ x: B.x - 2, y: B.y + 3 });
await page.mouse.click(B.x - 2, B.y + 3); await wait(200);
await page.mouse.click(B.x + 40, B.y + 220); await wait(200);
await page.keyboard.press("Enter"); await wait(500);
const [P1] = await fresh(before);
check("the Polyline's second corner sits exactly midway", P1?.geom.kind === "polyline" && P1.geom.points.length === 3 && same(P1.geom.points[1], mid), JSON.stringify(P1?.geom.points?.length));
await page.keyboard.press("Escape"); await wait(300);

check("no page errors", errors.length === 0, errors.join(" | "));
console.log(failures === 0 ? "all passed" : `${failures} failed`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
