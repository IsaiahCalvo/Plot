// Ctrl+drag (Cmd on a Mac) copies, as in Visio ("Press and hold the Ctrl key while you drag the shape that
// you want to duplicate") and draw.io ("Hold Ctrl and drag a shape ... to clone (duplicate) it. This shortcut
// can also clone multiple selected shapes"; mxGraphHandler reads the key on every keydown/keyup and on the
// release). Checks, on a wall layout he draws and on the floor plan: the original stays, the copy lands where
// it is dropped, one Ctrl+Z takes the copy off, pressing or letting go of Ctrl mid-drag swaps copy and move,
// a Ctrl+click still adds to or takes from the pick, the pointer wears the copy cursor, and no frame blinks.
// On the built site (npm run site:build):  node scripts/copy-drag-walk.mjs <base url> <shots dir>
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { jobs, SCHOOL, viewportMapper } from "./lib/site-walk-kit.mjs";
import { armTool, selectTool } from "./lib/control-sweep-draw.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/copy-drag-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failures = 0;
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) failures += 1; };
const job = async () => (await jobs(page))[SCHOOL];
const layoutOf = async (id) => (await job())?.sections.flatMap((s) => s.sheets).find((s) => s.id === id)?.handLayout;
const svgSel = (id) => `svg[data-hand-sheet="${id}"]`;
const at = (id, x, y) => page.evaluate(({ sel, x, y }) => { const p = new DOMPoint(x, y).matrixTransform(document.querySelector(sel).getScreenCTM()); return { x: p.x, y: p.y }; }, { sel: svgSel(id), x, y });
const center = async (sel) => { const r = await page.locator(sel).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const copyCursor = () => page.evaluate(() => document.documentElement.classList.contains("is-copy-drag") && getComputedStyle(document.querySelector("[data-desk]")).cursor === "copy");
const fades = () => page.evaluate(() => [".save-state", ".toast", ".canvas-menu", ".hand-card", ".popover"].flatMap((sel) => [...document.querySelectorAll(sel)].map((el) => { const r = el.getBoundingClientRect(); return `${r.left - 40},${r.top - 4},${r.right + 4},${r.bottom + 4}`; })));

/** Film one step (Chrome sends a frame per paint) and count frames unlike both the start and the end. */
async function filmed(name, step) {
  const dir = path.join(outDir, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  // A card shutting or a toast coming are fades on purpose, before or after.
  const faded = await fades();
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await step();
  await wait(900);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(f, "base64")));
  const said = execFileSync("python3", [path.join(import.meta.dirname, "flash-film-diff.py"), dir, ...faded, ...(await fades())], { encoding: "utf8" });
  const worst = Number(/worst transient (\d+)/.exec(said)?.[1] ?? "0");
  check(worst === 0, `${name}: no frame blinks (${frames.length} frames, worst ${worst} px)`);
}

async function dragTile(part, to) {
  const tile = page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id: part })}']`).first();
  await tile.scrollIntoViewIfNeeded();
  const b = await tile.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await wait(100);
  await page.mouse.up();
  await wait(500);
}

/** Press at `from`, travel to `to` in steps, with `during` run part way, then let go. */
async function drag(from, to, { during, before } = {}) {
  await page.mouse.move(from.x, from.y);
  if (before) await before();
  await page.mouse.down();
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  await page.mouse.move(mid.x, mid.y, { steps: 6 });
  if (during) await during();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await wait(120);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);

  // ---- A wall layout he draws (Visio's page) ----
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", "handWall");
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await wait(1200);
  const g = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  await dragTile("PLY", await at(g, 1.6, 2.3));
  await dragTile("AC42", await at(g, 2.5, 3));
  await dragTile("UPS", await at(g, 7, 2.6));
  let layout = await layoutOf(g);
  const acp = layout.boxes.find((b) => b.part.id === "AC42");
  const ups = layout.boxes.find((b) => b.part.id === "UPS");
  check(Boolean(acp && ups), "plywood, an AC42 and a UPS are on the wall");
  const n0 = layout.boxes.length;
  const boxSel = (id) => `${svgSel(g)} [data-hand-box="${id}"]`;

  // 1. Ctrl held from the press: the AC42 stays, a copy lands where it is dropped.
  const c = await center(boxSel(acp.id));
  await drag(c, { x: c.x + 120, y: c.y + 10 }, { before: () => page.keyboard.down("Control") });
  check(await copyCursor(), "during a Ctrl+drag the pointer wears the copy cursor");
  check((await page.locator(`${svgSel(g)} [data-hand-box]`).count()) === n0 + 1, "the drag shows the copy beside the original");
  await page.screenshot({ path: path.join(outDir, "hand-copy-dragging.png") });
  await filmed("hand-copy-drop", async () => { await page.mouse.up(); });
  await page.keyboard.up("Control");
  layout = await layoutOf(g);
  const acps = layout.boxes.filter((b) => b.part.id === "AC42");
  const orig = acps.find((b) => b.id === acp.id);
  const made = acps.find((b) => b.id !== acp.id);
  check(layout.boxes.length === n0 + 1 && acps.length === 2, `the drop adds one AC42 (${acps.length} now)`);
  check(orig && orig.xIn === acp.xIn && orig.yIn === acp.yIn, "the original did not move");
  check(made && made.xIn > acp.xIn + 10, `the copy sits where it was dropped (x ${made?.xIn} from ${acp.xIn})`);
  check(made && made.tag && made.tag !== acp.tag, `the copy takes the next tag (${acp.tag} then ${made?.tag})`);
  check(!(await page.evaluate(() => document.documentElement.classList.contains("is-copy-drag"))), "the copy cursor goes when the drag ends");
  check(await page.locator(`${boxSel(made?.id)}.is-picked`).count() === 1, "the copy is left picked, as draw.io picks its clones");
  await page.keyboard.press("Control+z");
  await wait(700);
  check((await layoutOf(g)).boxes.length === n0, "one Ctrl+Z takes the copy off");

  // 2. A plain drag that gets Ctrl part way copies; letting go of Ctrl before the drop moves.
  await drag(await center(boxSel(ups.id)), { x: (await center(boxSel(ups.id))).x + 100, y: (await center(boxSel(ups.id))).y }, { during: () => page.keyboard.down("Control") });
  check(await copyCursor(), "Ctrl pressed mid-drag turns it into a copy");
  await page.mouse.up();
  await page.keyboard.up("Control");
  await wait(700);
  layout = await layoutOf(g);
  check(layout.boxes.filter((b) => b.part.id === "UPS").length === 2 && layout.boxes.find((b) => b.id === ups.id)?.xIn === ups.xIn, "and the drop copies the UPS, the original stays");
  await page.keyboard.press("Control+z");
  await wait(700);
  await page.keyboard.down("Control");
  await drag(await center(boxSel(ups.id)), { x: (await center(boxSel(ups.id))).x + 100, y: (await center(boxSel(ups.id))).y }, { during: () => page.keyboard.up("Control") });
  check(!(await copyCursor()), "letting go of Ctrl mid-drag turns it back into a move");
  await page.mouse.up();
  await wait(700);
  layout = await layoutOf(g);
  check(layout.boxes.filter((b) => b.part.id === "UPS").length === 1 && layout.boxes.find((b) => b.id === ups.id)?.xIn > ups.xIn, "and the drop moves the UPS, no copy");
  await page.keyboard.press("Control+z");
  await wait(700);

  // 3. Ctrl+click still adds to the pick and takes out; then a Ctrl+drag copies the whole pick as one step.
  await page.keyboard.press("Escape");
  const click = async (id) => { const q = await center(boxSel(id)); await page.mouse.click(q.x, q.y); await wait(300); };
  const picked = () => page.locator(`${svgSel(g)} [data-hand-box].is-picked`).count();
  await click(ups.id);
  await page.keyboard.down("Control");
  await click(acp.id);
  check(await picked() === 2, `Ctrl+click adds the AC42 to the pick (${await picked()} picked)`);
  await click(acp.id);
  check(await picked() === 1, "a second Ctrl+click takes it out again");
  await click(acp.id);
  const u = await center(boxSel(acp.id));
  await drag(u, { x: u.x, y: u.y + 110 });
  check((await page.locator(`${svgSel(g)} [data-hand-box]`).count()) === n0 + 2, "a Ctrl+drag on the pick shows both copies");
  await page.screenshot({ path: path.join(outDir, "hand-copy-pick.png") });
  await page.mouse.up();
  await page.keyboard.up("Control");
  await wait(700);
  layout = await layoutOf(g);
  check(layout.boxes.length === n0 + 2, `the drop adds a copy of each picked box (${layout.boxes.length - n0})`);
  check(await page.locator(`${svgSel(g)} [data-hand-box].is-picked`).count() === 2, "and leaves the two copies picked");
  await page.keyboard.press("Control+z");
  await wait(700);
  check((await layoutOf(g)).boxes.length === n0, "one Ctrl+Z takes both copies off");

  // 4. Esc during a copy drag puts everything back.
  const e0 = await center(boxSel(acp.id));
  await drag(e0, { x: e0.x + 90, y: e0.y }, { before: () => page.keyboard.down("Control") });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.keyboard.up("Control");
  await wait(500);
  check((await layoutOf(g)).boxes.length === n0 && (await page.locator(`${svgSel(g)} [data-hand-box]`).count()) === n0, "Esc calls off a copy drag: no copy, none drawn");

  // ---- The floor plan (Devices and Shapes) ----
  const plan = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.getAttribute("data-sheet-tab")).find((id) => /^B/.test(id ?? "")));
  await page.click(`[data-sheet-tab="${plan}"]`);
  await wait(1200);
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(vp.x + vp.width * 0.97, vp.y + vp.height * 0.97);
  await wait(700);
  const devs = async () => (await job()).devices.filter((d) => d.placement?.kind === "placed" && d.placement.sheetId === plan);
  const before = await devs();
  const markId = await page.evaluate(() => {
    const vp = document.querySelector("[data-viewport]").getBoundingClientRect();
    const marks = [...document.querySelectorAll(".device-mark[data-device-id]")].filter((m) => { const r = m.getBoundingClientRect(); return r.width > 4 && r.left > vp.left + 150 && r.right < vp.right - 150 && r.top > vp.top + 150 && r.bottom < vp.bottom - 150; });
    return marks[0]?.getAttribute("data-device-id") ?? null;
  });
  check(Boolean(markId), `a Device on ${plan} to drag (${markId})`);
  const dev0 = before.find((d) => d.id === markId);
  const dc = await center(`.device-mark[data-device-id="${markId}"] .device-glyph, .device-mark[data-device-id="${markId}"]`);
  await page.mouse.click(dc.x, dc.y);
  await wait(400);
  await drag(dc, { x: dc.x + 80, y: dc.y + 40 }, { before: () => page.keyboard.down("Control") });
  check(await copyCursor(), "a Ctrl+drag on a Device wears the copy cursor");
  check(await page.locator(`[data-copy-home] .device-mark`).count() === 1, "and leaves a picture of the Device at home");
  await page.screenshot({ path: path.join(outDir, "device-copy-dragging.png") });
  await filmed("device-copy-drop", async () => { await page.mouse.up(); });
  await page.keyboard.up("Control");
  await wait(500);
  const after = await devs();
  const still = after.find((d) => d.id === markId);
  const fresh = after.filter((d) => !before.some((b) => b.id === d.id));
  check(after.length === before.length + 1 && fresh.length === 1, `the drop adds one Device (${after.length - before.length})`);
  check(still && Math.abs(still.placement.xIn - dev0.placement.xIn) < 1e-6 && Math.abs(still.placement.yIn - dev0.placement.yIn) < 1e-6, "the original Device did not move");
  check(fresh[0] && fresh[0].name !== dev0.name && fresh[0].placement.xIn > dev0.placement.xIn, `the copy is a new Device with its own tag, where it was dropped (${dev0.name} then ${fresh[0]?.name})`);
  check(await page.locator("[data-copy-home]").count() === 0, "no picture is left behind after the drop");
  await page.keyboard.press("Control+z");
  await wait(700);
  check((await devs()).length === before.length, "one Ctrl+Z takes the Device copy off");

  // A plain Device drag still moves.
  await page.mouse.click(dc.x, dc.y);
  await wait(300);
  await drag(dc, { x: dc.x + 60, y: dc.y });
  check(!(await copyCursor()) && (await page.locator("[data-copy-home]").count()) === 0, "a plain drag shows no copy");
  await page.mouse.up();
  await wait(600);
  const moved = (await devs()).find((d) => d.id === markId);
  check((await devs()).length === before.length && moved.placement.xIn > dev0.placement.xIn, "a plain drag moves the Device");
  await page.keyboard.press("Control+z");
  await wait(700);

  // Shapes: draw a Rectangle, then Ctrl+drag it.
  const shapesOf = async () => ((await job()).sections.flatMap((s) => s.sheets).find((s) => s.id === plan)?.shapes ?? []);
  const s0 = await shapesOf();
  await armTool(page, "rectangle");
  await wait(300);
  const r0 = { x: vp.x + vp.width * 0.3, y: vp.y + vp.height * 0.3 };
  await page.mouse.click(r0.x, r0.y);
  await page.mouse.click(r0.x + 80, r0.y + 50);
  await wait(500);
  await selectTool(page);
  await wait(300);
  const s1 = await shapesOf();
  const rect = s1.find((s) => !s0.some((o) => o.id === s.id));
  check(Boolean(rect), `a Rectangle is drawn (${rect?.geom?.kind})`);
  if (rect) {
    // On its top side, a quarter along: off the grips, on the line.
    const map = await viewportMapper(page);
    const { a, b } = rect.geom;
    const edge = map.at(a.xIn + (b.xIn - a.xIn) * 0.25, Math.min(a.yIn, b.yIn));
    await page.mouse.click(edge.x, edge.y);
    await wait(400);
    await drag(edge, { x: edge.x + 70, y: edge.y + 60 }, { before: () => page.keyboard.down("Control") });
    check(await copyCursor(), "a Ctrl+drag on a Shape wears the copy cursor");
    check(await page.locator(`[data-copy-home]`).count() >= 1, "and leaves a picture of the Shape at home");
    await page.screenshot({ path: path.join(outDir, "shape-copy-dragging.png") });
    await filmed("shape-copy-drop", async () => { await page.mouse.up(); });
    await page.keyboard.up("Control");
    await wait(600);
    const s2 = await shapesOf();
    const kept = s2.find((s) => s.id === rect.id);
    check(s2.length === s1.length + 1, `the drop adds one Shape (${s2.length - s1.length})`);
    check(JSON.stringify(kept?.geom) === JSON.stringify(rect.geom), "the original Shape did not move");
    check(await page.locator("[data-copy-home]").count() === 0, "no picture is left behind after the drop");
    await page.keyboard.press("Control+z");
    await wait(700);
    const s3 = await shapesOf();
    check(s3.length === s1.length && JSON.stringify(s3.find((s) => s.id === rect.id)?.geom) === JSON.stringify(rect.geom), "one Ctrl+Z takes the Shape copy off and leaves the original where it was");
  }
  check(errors.length === 0, `no page errors (${errors.join(" | ").slice(0, 300)})`);
} catch (error) {
  console.log("FAIL walk stopped:", error.message);
  failures += 1;
  await page.screenshot({ path: path.join(outDir, "stopped.png") }).catch(() => {});
} finally {
  await browser.close();
}
console.log(failures === 0 ? "copy drag: all ok" : `copy drag: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
