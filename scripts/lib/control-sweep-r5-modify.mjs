// Control sweep 5: every modify tool used on B01's plan the way an AutoCAD
// user works: pick, type the command, click points, type a value, Enter.
// Each says what the saved job must hold after it (control-sweep-r5-tools.mjs
// issues B01 before and after and checks the paper too).
import { clickShape, drawLines, shapesNow, typeCommand } from "./control-sweep-r5-kit.mjs";
import { wait } from "./control-sweep-r4-kit.mjs";

const H = (c) => [{ x: c.x - 300, y: c.y - 200 }, { x: c.x - 50, y: c.y - 200 }];
const V = (c) => [{ x: c.x - 200, y: c.y - 300 }, { x: c.x - 200, y: c.y - 100 }];
const SHORT = (c) => [{ x: c.x - 350, y: c.y - 200 }, { x: c.x - 260, y: c.y - 200 }];
const MEETS = (c) => [{ x: c.x - 50, y: c.y - 200 }, { x: c.x - 50, y: c.y - 60 }];
const click = async (page, p, gap = 250) => {
  await page.mouse.click(p.x, p.y);
  await wait(page, gap);
};
const type = async (page, words) => {
  await page.keyboard.type(words, { delay: 40 });
  await wait(page, 150);
};
const len = (g) => Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn);
const flat = (g) => Math.abs(g.a.yIn - g.b.yIn) < 1e-6;
const upright = (g) => Math.abs(g.a.xIn - g.b.xIn) < 1e-6;
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;

/** One shape drawn with a tool by its typed name: two clicks, then Esc. */
async function drawBy(page, letters, points) {
  await typeCommand(page, letters);
  for (const p of points) await click(page, p, 150);
  // Esc lets go of the Shape it left picked. A second Esc would leave the
  // Viewport, and a click on the Sheet picks only the Viewport.
  await page.keyboard.press("Escape");
  await wait(page, 300);
}

/**
 * name: the tool; lines: what to draw first; act(page, c, ids): what he does;
 * expect(diff, before): true when the job holds what the tool says.
 */
export const MODIFY = [
  { name: "Trim", lines: [H, V], act: async (page, _c, ids) => {
    await typeCommand(page, "TR");
    await clickShape(page, ids[0], 0.1);
  }, expect: (d, was) => d.changed.length === 1 && len(d.changed[0].geom) < len(was[0].geom) - 0.5 },
  { name: "Extend", lines: [SHORT, V], act: async (page, _c, ids) => {
    await typeCommand(page, "EX");
    await clickShape(page, ids[0], 0.9);
  }, expect: (d, was) => d.changed.length === 1 && near(d.changed[0].geom.b.xIn, was[1].geom.a.xIn) },
  { name: "Offset a Line, typed distance", lines: [H], act: async (page, c, ids) => {
    await typeCommand(page, "O");
    await type(page, "2");
    await clickShape(page, ids[0], 0.5);
    await click(page, { x: c.x - 150, y: c.y - 120 });
  }, expect: (d, was) => d.made.length === 1 && flat(d.made[0].geom) && near(len(d.made[0].geom), len(was[0].geom)) && d.made[0].geom.a.yIn > was[0].geom.a.yIn },
  { name: "Offset a Rectangle", draw: async (page, c) => drawBy(page, "REC", [{ x: c.x - 300, y: c.y - 250 }, { x: c.x - 150, y: c.y - 150 }]), act: async (page, c, ids) => {
    await typeCommand(page, "O");
    await clickShape(page, ids[0], 0.1);
    await click(page, { x: c.x - 100, y: c.y - 200 });
  }, expect: (d) => d.made.length === 1 && d.made[0].kind === "rectangle" },
  { name: "Offset a Circle", draw: async (page, c) => drawBy(page, "C", [{ x: c.x - 220, y: c.y - 200 }, { x: c.x - 160, y: c.y - 200 }]), act: async (page, c, ids) => {
    await typeCommand(page, "O");
    await clickShape(page, ids[0], 0.3);
    await click(page, { x: c.x - 120, y: c.y - 200 });
  }, expect: (d, was) => d.made.length === 1 && d.made[0].kind === "circle" && d.made[0].geom.r > was[0].geom.r },
  { name: "Fillet", lines: [H, V], act: async (page, _c, ids) => {
    await typeCommand(page, "F");
    await clickShape(page, ids[0], 0.1);
    await clickShape(page, ids[1], 0.1);
    // He clicked the short left part of the first Line: AutoCAD keeps that part.
  }, expect: (d, was) => d.made.length === 1 && d.made[0].kind === "arc" && d.changed.length === 2 && near(Math.min(d.changed[0].geom.a.xIn, d.changed[0].geom.b.xIn), was[0].geom.a.xIn) },
  { name: "Fillet, typed radius 0", lines: [SHORT, V], act: async (page, _c, ids) => {
    await typeCommand(page, "F");
    await type(page, "0");
    await clickShape(page, ids[0], 0.5);
    await clickShape(page, ids[1], 0.9);
  }, expect: (d, was) => d.made.length === 0 && d.changed.length === 2 && near(d.changed[0].geom.b.xIn, was[1].geom.a.xIn) },
  { name: "Chamfer", lines: [H, V], act: async (page, _c, ids) => {
    await typeCommand(page, "CHA");
    await clickShape(page, ids[0], 0.1);
    await clickShape(page, ids[1], 0.1);
  }, expect: (d) => d.made.length === 1 && d.made[0].kind === "line" && d.changed.length === 2 },
  { name: "Move, typed distance", lines: [H], act: async (page, c, ids) => {
    await clickShape(page, ids[0], 0.5);
    await typeCommand(page, "M");
    await click(page, H(c)[0]);
    await page.mouse.move(c.x - 300, c.y - 100);
    await type(page, "2");
    await page.keyboard.press("Enter");
  }, expect: (d, was) => d.changed.length === 1 && d.changed[0].geom.a.yIn > was[0].geom.a.yIn && near(d.changed[0].geom.a.xIn, was[0].geom.a.xIn) },
  { name: "Copy", lines: [H], act: async (page, c, ids) => {
    await clickShape(page, ids[0], 0.5);
    await typeCommand(page, "CO");
    await click(page, H(c)[0]);
    await click(page, { x: c.x - 300, y: c.y - 150 });
  }, expect: (d) => d.made.length === 1 && flat(d.made[0].geom) },
  { name: "Rotate, typed angle", lines: [H], act: async (page, c, ids) => {
    await clickShape(page, ids[0], 0.5);
    await typeCommand(page, "RO");
    await click(page, { x: c.x - 175, y: c.y - 200 });
    await type(page, "90");
    await page.keyboard.press("Enter");
  }, expect: (d, was) => d.changed.length === 1 && upright(d.changed[0].geom) && near(len(d.changed[0].geom), len(was[0].geom)) },
  { name: "Scale, typed factor", lines: [H], act: async (page, c, ids) => {
    await clickShape(page, ids[0], 0.5);
    await typeCommand(page, "SC");
    await click(page, H(c)[0]);
    await type(page, "0.5");
    await page.keyboard.press("Enter");
  }, expect: (d, was) => d.changed.length === 1 && near(len(d.changed[0].geom), len(was[0].geom) / 2) },
  { name: "Mirror", lines: [H], act: async (page, c, ids) => {
    await clickShape(page, ids[0], 0.5);
    await typeCommand(page, "MI");
    await click(page, { x: c.x - 300, y: c.y - 120 }, 200);
    await click(page, { x: c.x, y: c.y - 120 });
  }, expect: (d, was) => d.made.length === 1 && d.made[0].geom.a.yIn > was[0].geom.a.yIn },
  { name: "Array, typed count", lines: [H], act: async (page, c, ids) => {
    await clickShape(page, ids[0], 0.5);
    await typeCommand(page, "AR");
    await click(page, H(c)[0]);
    await page.mouse.move(c.x - 300, c.y - 160);
    await type(page, "4");
    await page.keyboard.press("Enter");
  }, expect: (d) => d.made.length === 3 },
  { name: "Polar array", lines: [H], act: async (page, c, ids) => {
    await clickShape(page, ids[0], 0.5);
    await typeCommand(page, "POLAR");
    await click(page, { x: c.x - 175, y: c.y - 200 });
    await type(page, "4");
    await page.keyboard.press("Enter");
  }, expect: (d) => d.made.length === 3 },
  { name: "Break", lines: [H], act: async (page, _c, ids) => {
    await typeCommand(page, "BR");
    await clickShape(page, ids[0], 0.5);
    // Break takes two points since Nov 2 (AutoCAD's BREAK); "@" is the first point again: a cut with no gap.
    await type(page, "@");
    await page.keyboard.press("Enter");
  }, expect: (d) => d.made.length === 2 && d.gone.length === 1 },
  { name: "Divide", lines: [H], act: async (page, _c, ids) => {
    await typeCommand(page, "DIV");
    await clickShape(page, ids[0], 0.5);
  }, expect: (d) => d.made.length === 3 && d.gone.length === 1 },
  { name: "Join", lines: [H, MEETS], act: async (page, _c, ids) => {
    await clickShape(page, ids[0], 0.5);
    await clickShape(page, ids[1], 0.5, ["Shift"]);
    await typeCommand(page, "J");
  }, expect: (d) => d.made.length === 1 && d.made[0].kind === "polyline" && d.gone.length === 2 },
  { name: "Explode", draw: async (page, c) => drawBy(page, "REC", [{ x: c.x - 300, y: c.y - 250 }, { x: c.x - 150, y: c.y - 150 }]), act: async (page, _c, ids) => {
    await clickShape(page, ids[0], 0.3);
    await typeCommand(page, "EXPLODE");
  }, expect: (d) => d.made.length === 4 && d.gone.length === 1 },
  { name: "Erase", lines: [H, V], act: async (page, _c, ids) => {
    await typeCommand(page, "E");
    await clickShape(page, ids[0], 0.3);
  }, expect: (d) => d.gone.length === 1 && d.made.length === 0 },
];

/** Draws what a check starts from; returns the new Shapes' ids in drawing order. */
export async function startFrom(page, c, check) {
  const was = await shapesNow(page);
  if (check.draw) await check.draw(page, c);
  else await drawLines(page, check.lines.map((line) => line(c)));
  const now = await shapesNow(page);
  const seen = new Set(was.map((s) => s.id));
  return now.filter((s) => !seen.has(s.id));
}
