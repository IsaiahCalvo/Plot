// The wall layouts Plot draws (G Sheets), Visio's feel (support.microsoft.com "Select, move, resize,
// and rotate shapes"): a click on a box picks the box, never the Viewport frame; a box on the plywood
// drags, drawn moving under the pointer, snapped to 2 in and kept on the plywood, with no jump on drop;
// Shift holds one axis; Esc puts it back; arrows nudge it; Ctrl+Z undoes a move; rack gear stays put.
// On the built site (npm run site:build):  node scripts/visio-wall-walk.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";
import { armTool, selectTool } from "./lib/control-sweep-draw.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/visio-wall-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0, failures = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `wall-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) failures += 1; };
const KEY = "closet-mdf/acp:LPS-1-01";
const hitSel = (key) => `svg.wall-field-sheet [data-wall-box="${key}"]`;
const hitBox = (key) => page.locator(hitSel(key)).boundingBox();
const offset = async () => (await jobs(page))[SCHOOL]?.overrides?.["wall/closet-mdf/acp:LPS-1-01/offset"]?.value ?? null;
/** The white enclosure the drawing paints under a hit, client px. */
const artUnder = (key) => page.evaluate((sel) => {
  const hit = document.querySelector(sel).getBoundingClientRect();
  const rects = [...document.querySelectorAll("svg.wall-field-sheet g.ds-generated rect")].map((r) => r.getBoundingClientRect());
  const best = rects.map((r) => ({ r, d: Math.abs(r.left - hit.left) + Math.abs(r.top - hit.top) + Math.abs(r.width - hit.width) + Math.abs(r.height - hit.height) })).sort((a, b) => a.d - b.d)[0];
  return best && best.d < 2 ? { x: best.r.left, y: best.r.top } : null;
}, hitSel(key));
const framePicked = () => page.evaluate(() => [...document.querySelectorAll("[data-viewport-edge]")].some((e) => e.classList.contains("is-picked")));

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await page.click('[data-sheet-tab="G2"]');
  await page.waitForSelector(hitSel(KEY));
  await wait(800);

  // 1. A click picks the box, not the frame.
  let b = await hitBox(KEY);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await wait(500);
  check(!(await framePicked()), "a click on LPS-1-01 does not pick the Viewport frame");
  check(await page.locator(".selection-bar, [data-selection-bar]").first().isVisible().catch(() => false), "it picks what the box holds (the selection bar shows)");
  await shot("click");

  // 2. Drag: drawn moving, no jump on drop, snapped to 2 in.
  b = await hitBox(KEY);
  const art0 = await artUnder(KEY);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 45, b.y + b.height / 2 + 17, { steps: 10 });
  await wait(150);
  const artMid = await artUnder(KEY);
  const hitMid = await hitBox(KEY);
  // Visio's dynamic grid: a box near another box's side or center snaps to it and shows a guide, else the 2 in grid.
  const guided = await page.$$eval("svg.wall-field-sheet .wall-guide", (els) => els.map((el) => (el.getAttribute("x1") === el.getAttribute("x2") ? "x" : "y")));
  check(artMid && art0 && artMid.x - art0.x > 25, `the box's drawing moves with the pointer (${art0?.x.toFixed(0)} to ${artMid?.x.toFixed(0)})`);
  await shot("dragging");
  await page.mouse.up();
  await wait(900);
  const artEnd = await artUnder(KEY);
  const hitEnd = await hitBox(KEY);
  check(artEnd && Math.abs(artEnd.x - artMid.x) < 0.6 && Math.abs(artEnd.y - artMid.y) < 0.6, `the drop leaves it where it was drawn (${artEnd && artMid ? `${(artEnd.x - artMid.x).toFixed(2)}, ${(artEnd.y - artMid.y).toFixed(2)}` : "?"} px)`);
  check(Math.abs(hitEnd.x - hitMid.x) < 0.6 && Math.abs(hitEnd.y - hitMid.y) < 0.6, "and its hit did not jump");
  const off1 = await offset();
  check(off1 && (off1.dxIn % 2 === 0 || guided.includes("x")) && (off1.dyIn % 2 === 0 || guided.includes("y")) && off1.dxIn > 0, `the move is saved on the 2 in grid, or on the guide it showed (${JSON.stringify(off1)}, guides ${guided.join("") || "none"})`);
  check(!(await framePicked()), "the drag picked no frame");
  await shot("dropped");

  // 3. Shift holds one axis.
  b = await hitBox(KEY);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.keyboard.down("Shift");
  await page.mouse.move(b.x + b.width / 2 + 10, b.y + b.height / 2 + 50, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await wait(800);
  const off2 = await offset();
  check(off2.dxIn === off1.dxIn && off2.dyIn > off1.dyIn, `Shift kept it plumb (${JSON.stringify(off1)} to ${JSON.stringify(off2)})`);

  // 4. Esc in a drag puts it back.
  b = await hitBox(KEY);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2, { steps: 6 });
  await page.keyboard.press("Escape");
  await wait(150);
  const back = await hitBox(KEY);
  await page.mouse.up();
  await wait(600);
  check(Math.abs(back.x - b.x) < 0.6, "Esc draws it back in its place");
  check(JSON.stringify(await offset()) === JSON.stringify(off2), "and saves nothing");

  // 5. Arrows nudge 2 in; Ctrl+Z undoes it.
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.keyboard.press("ArrowLeft");
  await wait(700);
  const off3 = await offset();
  check(off3.dxIn === off2.dxIn - 2 && off3.dyIn === off2.dyIn, `an arrow nudges it 2 in (${JSON.stringify(off3)})`);
  await page.keyboard.press("Control+z");
  await wait(700);
  check(JSON.stringify(await offset()) === JSON.stringify(off2), "Ctrl+Z puts it back");

  // 5b. A burst of arrows is one Undo, as a Device nudge is; an Undo before the burst's pause too, and the box is drawn back.
  for (let i = 0; i < 3; i += 1) { await page.keyboard.press("ArrowDown"); await wait(100); }
  const drawn = await hitBox(KEY);
  check(drawn.y > b.y + 2, "each press draws the box where it lands");
  await wait(900);
  const off4 = await offset();
  check(off4.dyIn === off2.dyIn + 6 && off4.dxIn === off2.dxIn, `three arrows nudge it 6 in (${JSON.stringify(off4)})`);
  await page.keyboard.press("Control+z");
  await wait(700);
  check(JSON.stringify(await offset()) === JSON.stringify(off2), "one Ctrl+Z puts the whole burst back");
  for (let i = 0; i < 2; i += 1) { await page.keyboard.press("ArrowDown"); await wait(100); }
  await page.keyboard.press("Control+z");
  await wait(700);
  check(JSON.stringify(await offset()) === JSON.stringify(off2) && Math.abs((await hitBox(KEY)).y - b.y) < 0.6, "Ctrl+Z right after the last press puts it back, and draws it there");

  // 6. It cannot leave the plywood: a long drag left stops at the edge, and the saved move is the one drawn.
  b = await hitBox(KEY);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x - 600, b.y + b.height / 2, { steps: 12 });
  await wait(150);
  const edge = await hitBox(KEY);
  await page.mouse.up();
  await wait(800);
  const ply = await page.evaluate(() => {
    const rects = [...document.querySelectorAll("svg.wall-field-sheet g.ds-generated rect")].map((r) => r.getBoundingClientRect()).filter((r) => r.height > 300);
    return rects.sort((a, b) => a.left - b.left)[0]?.left ?? null;
  });
  const after = await hitBox(KEY);
  check(ply !== null && edge.x >= ply - 1, `it stops at the plywood's left edge (box ${edge.x.toFixed(0)}, plywood ${ply?.toFixed(0)})`);
  check(Math.abs(after.x - edge.x) < 0.6, "and stays where it stopped");
  await shot("at-edge");

  // 7. Rack gear does not drag.
  const pp = await hitBox("closet-mdf/pp1");
  await page.mouse.move(pp.x + pp.width / 2, pp.y + pp.height / 2);
  await page.mouse.down();
  await page.mouse.move(pp.x + pp.width / 2 + 40, pp.y + pp.height / 2 + 40, { steps: 6 });
  await page.mouse.up();
  await wait(500);
  const pp2 = await hitBox("closet-mdf/pp1");
  check(Math.abs(pp2.x - pp.x) < 0.5 && Math.abs(pp2.y - pp.y) < 0.5, "a patch panel in the rack stays in its rack unit");

  // 8. With Rectangle armed a click on a box is the Rectangle's corner, not a pick of the box.
  const g2Shapes = async () => ((await jobs(page))[SCHOOL]?.sections ?? []).flatMap((section) => section.sheets).find((sheet) => sheet.id === "G2")?.shapes?.length ?? 0;
  await page.keyboard.press("Escape");
  await wait(300);
  const had = await g2Shapes();
  const offWas = JSON.stringify(await offset());
  await armTool(page, "rectangle");
  await wait(400);
  b = await hitBox(KEY);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await wait(200);
  await page.mouse.click(b.x + b.width / 2 + 70, b.y + b.height / 2 + 45);
  await wait(600);
  await selectTool(page);
  await wait(400);
  check((await g2Shapes()) === had + 1, "a Rectangle starts on a box when its tool is armed");
  check(JSON.stringify(await offset()) === offWas, "and the box stays where it was");
  await shot("rectangle-over-box");
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
