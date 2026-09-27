import { chromium } from "playwright";
import { clickFirst, dismissDialogs } from "../scripts/lib/chrome-doors.mjs";

const base = process.env.PROBE_URL ?? "http://127.0.0.1:5410";
const SHOTS = "docs/ui/build-v2/integration";
let bad = 0;
const say = (name, ok, note = "") => {
  if (!ok) bad += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${note ? ` · ${note}` : ""}`);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => say(`page error: ${error.message}`, false));
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });

const shapes = () => page.locator("[data-shape-id], [data-text-shape]").count();
const camera = () =>
  page.evaluate(() => {
    const desk = document.querySelector(".desk");
    return {
      zoom: Number.parseFloat(getComputedStyle(desk).getPropertyValue("--desk-zoom")) || 1,
      left: desk.scrollLeft,
      top: desk.scrollTop,
      focus: desk.dataset.focus,
    };
  });
const viewportPoint = async (dx = 0, dy = 0) => {
  const box = await page.locator("[data-viewport]").boundingBox();
  return { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy };
};
const drag = async (from, to, options = {}) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  if (options.shift) await page.keyboard.down("Shift");
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  if (options.escape) await page.keyboard.press("Escape");
  await page.mouse.up();
  if (options.shift) await page.keyboard.up("Shift");
  await page.waitForTimeout(180);
};

// 1. New job, one sheet.
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
await page.fill("#job-folder", "");
await page.fill("#project-name", "");
await page.click("#create");
await page.waitForTimeout(250);
say("empty job name refused", (await page.locator("[data-create-dialog]").count()) > 0, await page.locator(".field-error, .dialog .error").first().innerText().catch(() => "dialog still up"));
await page.fill("#job-folder", `QA-desk-${Date.now()}`);
await page.fill("#project-name", "Woodland Park Public Library");
await page.click("#create");
await page.waitForTimeout(500);
await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(400);
say("sheet on the desk", (await page.locator("[data-desk='sheet']").count()) > 0);

// 2. Draw four shapes by drag.
const drawn = [];
for (const [tool, dx] of [["line", -320], ["arrow", -180], ["rectangle", -20], ["circle", 180]]) {
  const before = await shapes();
  const picked = await clickFirst(page, `[data-desk-tool="${tool}"]`);
  const from = await viewportPoint(dx, -60);
  await drag(from, { x: from.x + 90, y: from.y + 70 });
  const after = await shapes();
  say(`drag out a ${tool}`, picked.ok && after > before, `${before} → ${after}`);
  drawn.push(tool);
}

// 3. Select, move, resize, rotate, drag an endpoint, Shift-constrain. Shapes are
// hit on their stroke, so a hollow rectangle is clicked on its edge and the line
// through the middle of its own box.
await clickFirst(page, '[data-desk-tool="select"]');
// Selecting a shape lifts it to the top of the layer, so every shape here is
// followed by its id rather than by its place in the paint order.
const handles = () => page.locator("[data-handle]").count();
const boxOf = (id) => page.locator(`[data-shape-id="${id}"]`).boundingBox();
const markOf = (id) => page.locator(`[data-shape-id="${id}"]`).innerHTML();
const held = () => page.locator("[data-handle]").first().getAttribute("data-handle-shape").catch(() => null);
const idPainting = async (tag) => {
  for (const mark of await page.locator("[data-shape-id]").all()) {
    if ((await mark.innerHTML()).includes(`<${tag}`)) return mark.getAttribute("data-shape-id");
  }
  return null;
};
// A hollow shape is hit on its stroke, so a click in the middle of its box lands
// on the paper. The page is asked which point is really on this shape and clear
// of anything painted over it, rather than guessing at where an edge runs.
const pointOn = (id) =>
  page.evaluate((shapeId) => {
    const mark = document.querySelector(`[data-shape-id="${shapeId}"]`);
    if (!mark) return null;
    const box = mark.getBoundingClientRect();
    for (let step = 1; step < 40; step += 1) {
      const along = step / 40;
      for (const point of [
        { x: box.left + box.width * along, y: box.top + 3 },
        { x: box.left + 3, y: box.top + box.height * along },
        { x: box.left + box.width * along, y: box.top + box.height * along },
        { x: box.left + box.width * along, y: box.bottom - 3 },
      ]) {
        const hit = document.elementFromPoint(point.x, point.y);
        if (hit && hit.closest(`[data-shape-id="${shapeId}"]`)) return point;
      }
    }
    return null;
  }, id);
const clickEdge = async (id) => {
  const point = await pointOn(id);
  if (!point) return false;
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(220);
  return true;
};

const lineId = await idPainting("path");
await clickEdge(lineId);
say("click selects the line", (await held()) === lineId, `${await handles()} handles`);

// A quarter of the way along the line, clear of the bend handle sitting on its
// middle: dragging the body of a shape moves it.
const beforeMove = await boxOf(lineId);
await drag(
  { x: beforeMove.x + beforeMove.width / 4, y: beforeMove.y + beforeMove.height / 4 },
  { x: beforeMove.x + beforeMove.width / 4 + 60, y: beforeMove.y + beforeMove.height / 4 + 30 },
);
const afterMove = await boxOf(lineId);
const moved = Math.round(afterMove.x - beforeMove.x);
say("drag moves the selection", moved > 40 && moved < 90, `moved ${moved} px for a 60 px drag`);

// The line's own handles are its two endpoints, so this is the endpoint drag.
const endpoint = await page.locator("[data-handle='p2']").first().boundingBox().catch(() => null);
if (endpoint) {
  const before = await boxOf(lineId);
  await drag({ x: endpoint.x + endpoint.width / 2, y: endpoint.y + endpoint.height / 2 }, { x: endpoint.x + 70, y: endpoint.y - 50 });
  const after = await boxOf(lineId);
  say("an endpoint drag reshapes the line", Math.abs(after.width - before.width) > 4 || Math.abs(after.height - before.height) > 4, `${Math.round(before.width)}x${Math.round(before.height)} → ${Math.round(after.width)}x${Math.round(after.height)}`);
} else {
  say("an endpoint drag reshapes the line", false, "no endpoint handle");
}

// The rectangle carries the resize and rotate checks. A circle would be the
// wrong shape to turn, since turning a circle about its own centre changes
// nothing at all.
// Esc first: a selected shape carries its own outline, and that outline is a
// rect, which would otherwise be mistaken for the rectangle.
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
const rectId = await idPainting("rect");
await clickEdge(rectId);
say("clicking an edge selects the rectangle", (await held()) === rectId, `${await handles()} handles`);
const corner = await page.locator("[data-handle='tl'], [data-handle='br']").first().boundingBox().catch(() => null);
if (corner) {
  const before = await boxOf(rectId);
  await drag({ x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 }, { x: corner.x - 50, y: corner.y - 40 });
  const after = await boxOf(rectId);
  say("a corner handle resizes it", Math.abs(after.width - before.width) > 4 || Math.abs(after.height - before.height) > 4, `${Math.round(before.width)}x${Math.round(before.height)} → ${Math.round(after.width)}x${Math.round(after.height)}`);
} else {
  say("a corner handle resizes it", false, "no corner handle");
}
// Rotation rewrites the geometry rather than wrapping it in a transform, so what
// says it turned is that the painted shape is not the shape it was.
const turning = await page.locator('[data-handle="mtr"]').first().boundingBox().catch(() => null);
if (turning) {
  const before = await markOf(rectId);
  await drag({ x: turning.x + turning.width / 2, y: turning.y + turning.height / 2 }, { x: turning.x + 90, y: turning.y + 70 });
  const after = await markOf(rectId);
  say("the rotate handle turns it", before !== after, before === after ? "the mark did not change" : "the mark changed");
} else {
  say("the rotate handle turns it", false, "no rotate handle painted");
}

// Esc during a gesture leaves the shape where it was.
const beforeEsc = await boxOf(rectId);
const grip = (await pointOn(rectId)) ?? { x: beforeEsc.x + 4, y: beforeEsc.y + beforeEsc.height / 2 };
await drag(grip, { x: grip.x + 120, y: grip.y + 90 }, { escape: true });
const afterEsc = await boxOf(rectId);
say("Esc during a drag puts it back", Math.abs(afterEsc.x - beforeEsc.x) < 2, `x ${Math.round(beforeEsc.x)} → ${Math.round(afterEsc.x)}`);

// 4. Marquee, then delete.
const countBefore = await shapes();
const start = await viewportPoint(-260, -160);
await drag(start, { x: start.x + 520, y: start.y + 320 });
const marqueed = await page.locator("[data-handle]").count();
await page.keyboard.press("Delete");
await page.waitForTimeout(200);
await dismissDialogs(page);
const countAfter = await shapes();
say("marquee then Delete", countAfter < countBefore, `${countBefore} → ${countAfter} shapes, ${marqueed} handles from the marquee`);

// 5. Undo everything, redo everything.
let steps = 0;
for (; steps < 40; steps += 1) {
  const undo = page.locator('[data-history="undo"]').first();
  if (await undo.isDisabled()) break;
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(90);
}
const emptied = await shapes();
say("Ctrl+Z walks all the way back", emptied === 0, `${steps} undos left ${emptied} shapes`);
let redos = 0;
for (; redos < 40; redos += 1) {
  const redo = page.locator('[data-history="redo"]').first();
  if (await redo.isDisabled()) break;
  await page.keyboard.press("Control+Shift+z");
  await page.waitForTimeout(90);
}
say("Ctrl+Shift+Z walks forward again", (await shapes()) === countAfter, `${redos} redos left ${await shapes()} shapes`);

await page.screenshot({ path: `${SHOTS}/qa-desktop-shapes.png` });
console.log(`\n${bad} failures`);
await browser.close();
process.exit(bad > 0 ? 1 : 0);
