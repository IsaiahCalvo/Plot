// Everyday floor plan editing against AutoCAD (docs/research/autocad-zoom-select-draw.md §2,
// Autodesk "To Select Objects" GUID-243E4DD0): click picks, Shift-click takes one off, Esc clears,
// window left to right picks only what is fully inside, crossing right to left picks what it
// touches, a drag moves, Esc during a drag puts it back, and Ctrl+Z undoes a move in one step.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/cad-basics-walk.mjs http://localhost:8811/ <out dir>
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base = "http://localhost:8811/", out = "."] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const picked = () => page.evaluate(() => [...document.querySelectorAll(".device-mark.is-selected")].map((n) => n.dataset.deviceId).sort());
const boxOf = (id) => page.evaluate((d) => { const r = document.querySelector(`.device-mark[data-device-id="${CSS.escape(d)}"]`)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; }, id);
const focus = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus);
const mid = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
async function drag(from, to, steps = 10) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
  await wait(500);
}

await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await openSheetTab(page, "B1");
// Work inside the plan: double-click bare paper in the viewport (AutoCAD MSPACE).
const vp = await page.locator("[data-viewport]").boundingBox();
const devices = await page.evaluate(() => [...document.querySelectorAll(".device-mark")].map((n) => ({ id: n.dataset.deviceId })));
// Two Devices on screen, far enough apart to drag between.
const shown = [];
for (const d of devices) {
  const b = await boxOf(d.id);
  if (b && b.x > vp.x + 80 && b.y > vp.y + 80 && b.x + b.w < vp.x + vp.width - 80 && b.y + b.h < vp.y + vp.height - 80) shown.push({ id: d.id, b });
}
await page.mouse.dblclick(vp.x + 30, vp.y + 30);
await wait(800);
const [a, b2] = shown;
const far = shown.find((s) => Math.hypot(mid(s.b).x - mid(a.b).x, mid(s.b).y - mid(a.b).y) > 120) ?? b2;
console.log("devices", shown.length, a.id, far.id);

await page.mouse.click(mid(a.b).x, mid(a.b).y);
await wait(400);
check("click picks the one under the cursor", JSON.stringify(await picked()) === JSON.stringify([a.id]), JSON.stringify(await picked()));
await page.keyboard.down("Shift");
await page.mouse.click(mid(far.b).x, mid(far.b).y);
await wait(300);
const both = await picked();
await page.mouse.click(mid(a.b).x, mid(a.b).y);
await page.keyboard.up("Shift");
await wait(300);
check("Shift-click adds, Shift-click again takes it off", both.length === 2 && JSON.stringify(await picked()) === JSON.stringify([far.id]), `${both.length} then ${JSON.stringify(await picked())}`);
await page.keyboard.press("Escape");
await wait(300);
check("Esc clears the pick and stays in the plan", (await picked()).length === 0 && (await focus()) === "viewport", `${JSON.stringify(await picked())} focus ${await focus()}`);

// Window (left to right) half over a Device: it is not picked. Crossing (right to left) the same box: it is.
const ab = (await boxOf(a.id));
const left = { x: ab.x - 30, y: ab.y - 30 };
const half = { x: ab.x + ab.w / 2, y: ab.y + ab.h + 30 };
await drag(left, half);
const win = await picked();
check("window left to right skips a Device it only half covers", !win.includes(a.id), JSON.stringify(win));
if (win.length) await page.keyboard.press("Escape");
await wait(200);
console.log("focus before crossing", await focus());
await drag({ x: half.x, y: half.y }, left);
const cross = await picked();
check("crossing right to left picks a Device it touches", cross.includes(a.id), JSON.stringify(cross));
await page.keyboard.press("Escape");
await wait(200);
await drag({ x: ab.x - 30, y: ab.y - 30 }, { x: ab.x + ab.w + 30, y: ab.y + ab.h + 30 });
check("window left to right picks a Device fully inside", (await picked()).includes(a.id), JSON.stringify(await picked()));
await page.screenshot({ path: `${out}/1-window.png` });
await page.keyboard.press("Escape");
await wait(300);

// AutoCAD (PICKADD 2): a drag adds to the pick; Shift-drag takes away (Autodesk, To Select Objects).
await page.mouse.click(mid(far.b).x, mid(far.b).y);
await wait(300);
const ab2 = await boxOf(a.id);
await drag({ x: ab2.x - 30, y: ab2.y - 30 }, { x: ab2.x + ab2.w + 30, y: ab2.y + ab2.h + 30 });
const added = await picked();
check("a drag adds to the pick", added.includes(a.id) && added.includes(far.id), JSON.stringify(added));
await page.keyboard.down("Shift");
await drag({ x: ab2.x - 30, y: ab2.y - 30 }, { x: ab2.x + ab2.w + 30, y: ab2.y + ab2.h + 30 });
await page.keyboard.up("Shift");
const less = await picked();
check("Shift-drag takes away from the pick", !less.includes(a.id) && less.includes(far.id), JSON.stringify(less));
await page.keyboard.press("Escape");
await wait(300);

// Move by drag, then undo: one step, back where it was.
const start = mid(await boxOf(a.id));
const before = { xIn: start.x, yIn: start.y };
await page.mouse.click(start.x, start.y);
await wait(300);
await drag(start, { x: start.x + 60, y: start.y + 40 }, 12);
await wait(900);
const m1 = mid(await boxOf(a.id));
const moved = { xIn: m1.x, yIn: m1.y };
check("a drag moves the Device", Math.abs(moved.xIn - before.xIn) > 20, `${before.xIn.toFixed(2)} -> ${moved.xIn.toFixed(2)}`);
await page.keyboard.press("Control+z");
await wait(900);
const u1 = mid(await boxOf(a.id));
const undone = { xIn: u1.x, yIn: u1.y };
check("Ctrl+Z puts the move back in one step", Math.abs(undone.xIn - before.xIn) < 1.5 && Math.abs(undone.yIn - before.yIn) < 1.5, `${undone.xIn.toFixed(3)} vs ${before.xIn.toFixed(3)}`);

// Esc during a drag puts it back (AutoCAD: Esc cancels the command in progress).
const s2 = mid(await boxOf(a.id));
await page.mouse.move(s2.x, s2.y);
await page.mouse.down();
await page.mouse.move(s2.x + 80, s2.y + 50, { steps: 10 });
await page.keyboard.press("Escape");
await page.mouse.up();
await wait(900);
const s3 = mid(await boxOf(a.id));
check("Esc during a drag puts the Device back", Math.abs(s3.x - s2.x) < 1.5 && Math.abs(s3.y - s2.y) < 1.5, `screen dx ${(s3.x - s2.x).toFixed(1)} dy ${(s3.y - s2.y).toFixed(1)}`);
await page.screenshot({ path: `${out}/2-after-esc.png` });

// COPY repeats from one base point until Enter (AutoCAD COPYMODE 0, its default; Autodesk COPY command help).
const count = () => page.evaluate(() => document.querySelectorAll(".device-mark").length);
const n0 = await count();
const c0 = mid(await boxOf(a.id));
await page.mouse.click(c0.x, c0.y);
await wait(300);
await page.keyboard.press("Control+k");
await wait(250);
await page.keyboard.type("copy");
await wait(300);
await page.keyboard.press("Enter");
await wait(500);
await page.mouse.click(c0.x, c0.y);
await wait(300);
await page.mouse.click(c0.x + 70, c0.y);
await wait(700);
await page.mouse.click(c0.x + 140, c0.y);
await wait(700);
const hint = await page.evaluate(() => document.querySelector(".desk-hint")?.textContent ?? "");
await page.screenshot({ path: `${out}/3-copies.png` });
await page.keyboard.press("Enter");
await wait(600);
const tool = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);
check("Copy repeats from one base point until Enter", (await count()) === n0 + 2 && tool === "select", `${n0} -> ${await count()}, tool ${tool}, hint "${hint}"`);
const spots = await page.evaluate(() => [...document.querySelectorAll(".device-mark")].slice(-2).map((n) => { const r = n.getBoundingClientRect(); return Math.round(r.x + r.width / 2); }));
check("each copy is offset from the originals, not from the last copy", spots.some((x) => Math.abs(x - (c0.x + 70)) < 8) && spots.some((x) => Math.abs(x - (c0.x + 140)) < 8), `${spots} vs ${Math.round(c0.x + 70)}, ${Math.round(c0.x + 140)}`);
await page.keyboard.press("Control+z");
await wait(600);
await page.keyboard.press("Control+z");
await wait(800);
check("two undos take both copies off", (await count()) === n0, `${await count()} vs ${n0}`);

// Space repeats the last command (keymap "repeat-command"; AutoCAD: Enter or Space at an empty prompt).
// Esc then ends COPY and keeps the copy already made (Autodesk: Esc cancels the command in progress).
const c1 = mid(await boxOf(a.id));
await page.mouse.click(c1.x, c1.y);
await wait(300);
await page.keyboard.press("Space");
await wait(500);
const again = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);
await page.mouse.click(c1.x, c1.y);
await wait(300);
await page.mouse.click(c1.x, c1.y + 70);
await wait(700);
await page.keyboard.press("Escape");
await wait(600);
const toolEsc = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);
check("Space repeats Copy; Esc ends it and keeps the copy made", again === "copy" && (await count()) === n0 + 1 && toolEsc !== "copy", `space tool ${again}, ${await count()} vs ${n0 + 1}, after Esc ${toolEsc}`);

// Tab steps through the snaps in reach while a tool asks for a point (AutoCAD OSNAP help: "Tab cycles").
await page.keyboard.press("Escape");
await wait(300);
const empty = { x: vp.x + 160, y: vp.y + vp.height - 60 };
const runLine = async () => { await page.keyboard.press("Control+k"); await wait(250); await page.keyboard.type("line"); await wait(300); await page.keyboard.press("Enter"); await wait(500); };
await runLine();
await page.mouse.click(empty.x, empty.y);
await wait(200);
await page.mouse.click(empty.x + 14, empty.y);
await wait(400);
await page.keyboard.press("Escape");
await wait(300);
if ((await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool)) !== "line") await runLine();
await page.mouse.move(empty.x + 4, empty.y + 30, { steps: 3 });
await page.mouse.move(empty.x + 5, empty.y + 1, { steps: 3 });
await wait(300);
const kind = () => page.evaluate(() => { const g = [...document.querySelectorAll(".snap-glyph[data-snap-kind]")].find((n) => n.getBoundingClientRect().width > 0); if (!g) return "none"; const r = g.getBoundingClientRect(); return `${g.getAttribute("data-snap-kind")}@${Math.round(r.x + r.width / 2)},${Math.round(r.y + r.height / 2)}`; });
const k1 = await kind();
await page.keyboard.press("Tab");
await wait(300);
const k2 = await kind();
await page.screenshot({ path: `${out}/4-tab-snap.png` });
await wait(200);
const focusAfterTab = await page.evaluate(() => document.activeElement?.tagName + "." + (document.activeElement?.className ?? ""));
check("Tab steps to the next snap in reach and keeps the keys on the desk", k1 !== "none" && k2 !== "none" && k1 !== k2 && focusAfterTab.startsWith("DIV.desk"), `${k1} -> ${k2}, focus ${focusAfterTab}`);
await page.keyboard.press("Escape");
await page.keyboard.press("Escape");

console.log("errors", errors);
console.log(JSON.stringify({ failed: results.filter((r) => !r.ok).map((r) => r.name) }));
await browser.close();
