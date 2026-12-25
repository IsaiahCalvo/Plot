// The curve fillet look's steps: what each draws, what it does by hand, and
// what the saved job must show after. Snap steps are in curve-fillet-snaps.mjs.
import { arc3, circle, click, line, made, placer, polyline, rectangle, typed, U } from "./curve-fillet-draw.mjs";
import { SNAP_STEPS } from "./curve-fillet-snaps.mjs";

/** The pair a Fillet joins: the Line or Arc ends on the round, which takes its Layer. */
const filletStep = (name, draw, radius, picks, expect) => ({
  name,
  draw: async (page, kit) => {
    kit.p = await placer(page, kit.c);
    return made(page, () => draw(page, kit.p));
  },
  act: async (page, kit, ids) => {
    await kit.typeCommand("F");
    // A typed digit goes to the Radius pill, as in Rayon.
    await page.keyboard.type(typed(radius), { delay: 30 });
    await kit.wait(200);
    for (const q of picks) await click(page, kit.p.at(...q), 250);
    return { prompt: await kit.prompt() };
  },
  expect,
});

const wholeStep = (name, letters, draw, size, pick, expect) => ({
  name,
  full: true,
  draw: async (page, kit) => {
    kit.p = await placer(page, kit.c);
    return made(page, () => draw(page, kit.p));
  },
  act: async (page, kit) => {
    await kit.typeCommand(letters);
    await page.keyboard.press("p");
    await kit.wait(250);
    await page.keyboard.type(typed(size), { delay: 30 });
    await kit.wait(200);
    const pressed = await page.locator('[data-edit-mode="corners"][data-mode-value="polyline"][aria-pressed="true"]:visible').count();
    const prompt = await kit.prompt();
    await page.screenshot({ path: `${process.argv[2] ?? "docs/ui/curve-fillet"}/${name}-bar.png` });
    await click(page, kit.p.at(...pick), 300);
    // A round keeps AutoCAD's three arc grips (its ends and middle), not one per step.
    const grips = await page.locator('.handle-vertex[data-handle^="v"]:visible').count();
    return { wholePressed: pressed > 0, prompt, grips };
  },
  expect,
});

export const STEPS = [
  filletStep(
    "fillet-line-circle",
    async (page, p) => {
      await line(page, p, [-1.5, 0.6], [1.5, 0.6]);
      await circle(page, p, [0, 0], 0.45);
    },
    0.3,
    [[1.1, 0.6], [0.42, 0.16]],
    (d) => d.made.length === 1 && d.made[0].kind === "arc" && d.changed.length === 1 && d.changed[0].kind === "line",
  ),
  filletStep(
    "fillet-two-arcs",
    async (page, p) => {
      await arc3(page, p, [-1.0, 0.4], [-0.6, 0.0], [-0.2, 0.4]);
      await arc3(page, p, [0.2, 0.4], [0.6, 0.0], [1.0, 0.4]);
    },
    0.25,
    [[-0.27, 0.17], [0.27, 0.17]],
    (d) => d.made.length === 1 && d.made[0].kind === "arc" && d.changed.length === 2 && d.changed.every((s) => s.kind === "arc"),
  ),
  wholeStep(
    "fillet-whole-polyline",
    "F",
    (page, p) => polyline(page, p, [[-1.2, 0.6], [-0.6, -0.3], [0, 0.6], [0.6, -0.3], [1.2, 0.6]]),
    0.15,
    [-0.9, 0.15],
    (d, was, f) => f.wholePressed && f.grips > 0 && f.grips <= 11 && d.made.length === 0 && d.changed.length === 1 && d.changed[0].geom.points.length > was[0].geom.points.length + 6,
  ),
  wholeStep(
    "chamfer-whole-rectangle",
    "CHA",
    (page, p) => rectangle(page, p, [-1, -0.4], [1, 0.5]),
    0.2,
    [0, -0.4],
    (d, _was, f) => f.wholePressed && d.changed.length === 1 && d.changed[0].kind === "polyline" && d.changed[0].geom.points.length === 8,
  ),
  {
    name: "circle-ttr",
    draw: async (page, kit) => {
      kit.p = await placer(page, kit.c);
      return made(page, async () => {
        await line(page, kit.p, [-1.4, 0.6], [1.4, 0.6]);
        await circle(page, kit.p, [0, -0.1], 0.35);
      });
    },
    act: async (page, kit) => {
      await kit.typeCommand("TTR");
      await page.keyboard.type(typed(0.25), { delay: 30 });
      await kit.wait(200);
      const prompt = await kit.prompt();
      await click(page, kit.p.at(0.6, 0.6), 250);
      await click(page, kit.p.at(0.3, 0.1), 300);
      return { prompt };
    },
    expect: (d) => d.made.length === 1 && d.made[0].kind === "circle" && d.changed.length === 0,
  },
  {
    name: "circle-ttt",
    draw: async (page, kit) => {
      kit.p = await placer(page, kit.c);
      return made(page, () => rectangle(page, kit.p, [-0.5, -0.5], [0.5, 0.7]));
    },
    act: async (page, kit) => {
      await kit.typeCommand("TTT");
      for (const q of [[-0.5, 0.1], [0, -0.5], [0.5, 0.1]]) await click(page, kit.p.at(...q), 250);
      return { prompt: await kit.prompt() };
    },
    expect: (d) => d.made.length === 1 && d.made[0].kind === "circle" && Math.abs(d.made[0].geom.r - 0.5 * U) < 0.05,
  },
  ...SNAP_STEPS,
];
