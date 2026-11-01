// The pin, the turn, a Device's turn and AutoCAD's typed ROTATE (scripts/handles-look.mjs).
import { readJob, sheetOf, toScreen, waitForJob } from "./match-lines-kit.mjs";

const near = (a, b, d) => Math.abs(a - b) <= d;
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const readouts = (page) => page.evaluate(() => [...document.querySelectorAll("text")].map((t) => t.textContent ?? "").filter((s) => /°|'|"/.test(s)));

function boundsOf(geom) {
  const pts = geom.kind === "rectangle" ? [geom.a, geom.b] : geom.points;
  const xs = pts.map((p) => p.xIn);
  const ys = pts.map((p) => p.yIn);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** Visio: rest the pointer on the rotate handle and the pin shows; then go to the pin (pin-show.ts). */
async function showPin(page, own, handle, wait) {
  const rot = center(await handle(page, "mtr", own));
  await page.mouse.move(rot.x, rot.y);
  await wait(250);
}

/** Visio's Pin Pos in the panel puts the pin on one of nine spots (pin-pos.ts). */
async function pinPos(page, wait, name) {
  await page.selectOption("[data-pp-pin]", name);
  await wait(400);
}

export async function run({ page, shot, check, wait, file, phone, own, pick, drag, handle, inch, around, rectOf }) {
  // The pin: hidden until the pointer rests on the rotate handle, as in Visio.
  await pick();
  const hidden = await page.evaluate(() => getComputedStyle(document.querySelector(".kit-pin")).opacity);
  if (!phone) check(hidden === "0", `the pin stays out of sight until the pointer rests on the rotate handle (opacity ${hidden})`);
  await showPin(page, own, handle, wait);
  const shown = await page.evaluate(() => getComputedStyle(document.querySelector(".kit-pin")).opacity);
  check(shown === "1", `resting on the rotate handle shows the pin (opacity ${shown})`);
  // Drag it near the top left corner and it snaps there.
  let pin = center(await handle(page, "pin", own));
  const tl = await toScreen(page, 4, 3);
  await drag(page, pin, { x: tl.x + 4, y: tl.y + 3 });
  pin = center(await handle(page, "pin", own));
  check(near(pin.x, tl.x, 4) && near(pin.y, tl.y, 4), `the pin snaps onto the top left corner (${Math.round(pin.x)},${Math.round(pin.y)} against ${Math.round(tl.x)},${Math.round(tl.y)})`);
  await shot("pin-on-corner", around);

  const said = await page.evaluate(() => document.querySelector("[data-pp-pin]")?.value ?? "");
  check(said === "Top-Left", `the panel's Pin Pos reads Top-Left (${said})`);

  // Visio's Pin Pos puts it back in the middle; the Shape stays where it is.
  await pinPos(page, wait, "Center-Center");
  pin = center(await handle(page, "pin", own));
  const mid = await toScreen(page, 6.5, 4.5);
  check(near(pin.x, mid.x, 4) && near(pin.y, mid.y, 4), "Pin Pos Center-Center puts the pin back in the middle");

  // A resize holds the far side wherever the pin is (Visio). Alt drops the pin off the stops.
  const fifth = await toScreen(page, 5, 4.5);
  await showPin(page, own, handle, wait);
  await drag(page, pin, fifth, { keys: ["Alt"] });
  const mr = center(await handle(page, "mr", own));
  let size = [];
  await drag(page, mr, { x: mr.x + inch, y: mr.y }, { beforeUp: async () => { size = await readouts(page); } });
  let job = await waitForJob(file, (j) => near(rectOf(j).geom.b.xIn, 10, 0.08));
  let g = rectOf(job).geom;
  check(near(g.a.xIn, 4, 0.08) && near(g.b.xIn, 10, 0.08), `with the pin moved left, the right pill still holds the left side (${g.a.xIn.toFixed(2)} to ${g.b.xIn.toFixed(2)}, 4 to 10 expected)`);
  check(size.length > 0, `a resize shows its size while it moves (${size.slice(0, 2).join(", ")})`);
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => near(rectOf(j).geom.b.xIn, 9, 0.02));

  // Turn about the pin: put it on the top left corner, then Shift-turn a quarter.
  await pick();
  await pinPos(page, wait, "Center-Center");
  await showPin(page, own, handle, wait);
  pin = center(await handle(page, "pin", own));
  // On a phone the box sits at the left edge, so the turn goes about the bottom right corner.
  const cornerIn = phone ? { xIn: 9, yIn: 6 } : { xIn: 4, yIn: 3 };
  const corner = await toScreen(page, cornerIn.xIn, cornerIn.yIn);
  await drag(page, pin, { x: corner.x - 3, y: corner.y - 3 });
  pin = center(await handle(page, "pin", own));
  const rot = center(await handle(page, "mtr", own));
  let angle = [];
  await drag(page, rot, null, { about: pin, turn: 90, keys: ["Shift"], beforeUp: async () => { angle = await readouts(page); await shot("turning", { ...around, x: around.x - inch * 3, width: around.width + inch * 3 }); } });
  job = await waitForJob(file, (j) => rectOf(j).geom.kind !== "rectangle");
  const b = boundsOf(rectOf(job).geom);
  const kept = phone ? near(b.x0, 9, 0.1) && near(b.y1, 6, 0.1) : near(b.x1, 4, 0.1) && near(b.y0, 3, 0.1);
  check(kept && near(b.x1 - b.x0, 3, 0.1), `Shift-turning a quarter about a corner pin keeps that corner put (x ${b.x0.toFixed(2)}..${b.x1.toFixed(2)}, y ${b.y0.toFixed(2)}..${b.y1.toFixed(2)})`);
  check(angle.some((s) => /90°/.test(s)), `the turn shows its angle while it moves (${angle.slice(0, 2).join(", ")})`);
  await page.keyboard.press("Control+z");
  job = await waitForJob(file, (j) => rectOf(j).geom.kind === "rectangle");
  check(rectOf(job).geom.kind === "rectangle", "Undo takes the turn back");
  await page.keyboard.press(phone ? "Control+y" : "Control+Shift+z");
  job = await waitForJob(file, (j) => rectOf(j).geom.kind !== "rectangle");
  check(rectOf(job).geom.kind !== "rectangle", "Redo turns it again");
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => rectOf(j).geom.kind === "rectangle");

  if (!phone) {
    // AutoCAD's typed ROTATE: pick, the dock's Rotate, a base point, type 90. Unchanged.
    await page.keyboard.press("Escape");
    await pick();
    await page.click('.dock-grid [data-desk-tool="rotate"]');
    await wait(150);
    // The base point is the bottom left corner, so the turned box stays on the paper.
    const basePt = await toScreen(page, 4, 6);
    await page.mouse.click(basePt.x, basePt.y);
    await page.keyboard.type("90");
    await page.keyboard.press("Enter");
    job = await waitForJob(file, (j) => rectOf(j).geom.kind !== "rectangle");
    const t = boundsOf(rectOf(job).geom);
    check(rectOf(job).geom.kind !== "rectangle" && (near(t.y1, 6, 0.02) || near(t.y0, 6, 0.02)) && (near(t.x1, 4, 0.02) || near(t.x0, 4, 0.02)) && near(t.x1 - t.x0, 3, 0.02), `typed ROTATE 90 about a clicked base point still works (x ${t.x0.toFixed(2)}..${t.x1.toFixed(2)}, y ${t.y0.toFixed(2)}..${t.y1.toFixed(2)})`);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    await waitForJob(file, (j) => rectOf(j).geom.kind === "rectangle");
  }

  // A phone opens a Device's details over it on a tap; Plot is a desktop app, so the Device turn is checked at desk width.
  if (phone) return;
  // A Device: round corners, the rotate handle, and a turn about its pin.
  await page.keyboard.press("Escape");
  // Devices live in the plan: a double-click on bare plan opens Viewport mode.
  const bare = await toScreen(page, 12, 9);
  await page.mouse.dblclick(bare.x, bare.y);
  await wait(600);
  const dev = await toScreen(page, 6, 9);
  await page.mouse.click(dev.x, dev.y);
  await wait(400);
  const dOwn = "[data-handle-group]";
  const dRot = await handle(page, "mtr", dOwn);
  const dCorners = await page.locator("[data-resize-handle].kit-dot").count();
  const ticks = await page.locator("[data-select-ticks]").count();
  check(Boolean(dRot) && (dCorners === 4 || ticks === 1), `a picked Device shows its frame (${dCorners} round corners, or corner ticks when small) and the rotate handle`);
  await shot("device", { x: dev.x - 90, y: dev.y - 110, width: 180, height: 200 });
  if (dRot) {
    await drag(page, center(dRot), null, { about: dev, turn: 90, keys: ["Shift"] });
    const job2 = await waitForJob(file, (j) => Math.abs(j.devices[0].rotationDeg ?? 0) > 1);
    const deg = job2.devices[0].rotationDeg ?? 0;
    check(near(((deg % 360) + 360) % 360, 90, 0.5) || near(((deg % 360) + 360) % 360, 270, 0.5), `Shift-turning the Device's handle turns it a quarter (${deg})`);
    await page.keyboard.press("Control+z");
    await waitForJob(file, (j) => !j.devices[0].rotationDeg);
  }
  void readJob;
  void sheetOf;
}
