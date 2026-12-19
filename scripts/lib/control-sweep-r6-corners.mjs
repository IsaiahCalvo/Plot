// Control sweep 6: SWEEP-5's leftovers used end to end on B01's plan.
// Fillet and Chamfer on a Polyline's own corner (and a Rectangle's, which
// AutoCAD draws as a Polyline), and Align by its typed name, AL. Each runs
// through the same before-and-after paper check as sweep 5's modify tools.
import { clickShape, typeCommand } from "./control-sweep-r5-kit.mjs";
import { wait } from "./control-sweep-r4-kit.mjs";

const click = async (page, p, gap = 200) => {
  await page.mouse.click(p.x, p.y);
  await wait(page, gap);
};

/** A Polyline by PL: three corners, then Enter, as AutoCAD ends one. */
async function drawElbow(page, c) {
  await typeCommand(page, "PL");
  for (const p of [{ x: c.x - 320, y: c.y - 260 }, { x: c.x - 120, y: c.y - 260 }, { x: c.x - 120, y: c.y - 90 }]) await click(page, p, 150);
  await page.keyboard.press("Enter");
  await wait(page, 300);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(page, 300);
}

async function drawBox(page, c) {
  await typeCommand(page, "REC");
  await click(page, { x: c.x - 300, y: c.y - 250 }, 150);
  await click(page, { x: c.x - 120, y: c.y - 100 }, 150);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(page, 300);
}

/** Two Lines of different lengths, one above the other, starting at different x. */
const TOP = (c) => [{ x: c.x - 300, y: c.y - 240 }, { x: c.x - 100, y: c.y - 240 }];
const LOW = (c) => [{ x: c.x - 220, y: c.y - 140 }, { x: c.x - 60, y: c.y - 140 }];
const left = (g) => Math.min(g.a.xIn, g.b.xIn);

/** Two clicks on one Shape: the first side, then the side after the corner. */
const corner = (letters, a, b) => async (page, _c, ids) => {
  await typeCommand(page, letters);
  await clickShape(page, ids[0], a);
  await clickShape(page, ids[0], b);
};

const align = (letters) => async (page, _c, ids) => {
  await clickShape(page, ids[0], 0.5);
  await clickShape(page, ids[1], 0.5, ["Shift"]);
  await typeCommand(page, letters);
  await page.locator('[data-edit-align="left"]:visible').first().click();
  await wait(page, 400);
};

export const ROUND6_MODIFY = [
  { name: "Fillet a Polyline's corner", draw: drawElbow, act: corner("F", 0.25, 0.75),
    expect: (d, was) => d.made.length === 0 && d.changed.length === 1 && d.changed[0].kind === "polyline" && d.changed[0].geom.points.length > was[0].geom.points.length + 1 },
  { name: "Chamfer a Polyline's corner", draw: drawElbow, act: corner("CHA", 0.25, 0.75),
    expect: (d, was) => d.made.length === 0 && d.changed.length === 1 && d.changed[0].geom.points.length === was[0].geom.points.length + 1 },
  { name: "Fillet a Rectangle's corner", draw: drawBox, act: corner("F", 0.1, 0.35),
    expect: (d) => d.made.length === 0 && d.changed.length === 1 && d.changed[0].kind === "polyline" && d.changed[0].geom.closed && d.changed[0].geom.points.length > 5 },
  { name: "Chamfer a Rectangle's corner", draw: drawBox, act: corner("CHA", 0.1, 0.35),
    expect: (d) => d.made.length === 0 && d.changed.length === 1 && d.changed[0].kind === "polyline" && d.changed[0].geom.points.length === 5 },
  { name: "Align, typed AL", lines: [TOP, LOW], act: align("AL"),
    expect: (d, was) => d.changed.length === 1 && Math.abs(left(d.changed[0].geom) - Math.min(left(was[0].geom), left(was[1].geom))) < 0.01 },
  { name: "Align, typed ALIGN", lines: [TOP, LOW], act: align("ALIGN"),
    expect: (d, was) => d.changed.length === 1 && Math.abs(left(d.changed[0].geom) - Math.min(left(was[0].geom), left(was[1].geom))) < 0.01 },
];
