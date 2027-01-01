// Control sweep 5's helpers for the modify tools: draw a few Lines on B01's
// plan, arm a tool by typing its AutoCAD name, and read the Shapes the saved
// job keeps on the open Sheet (in plan inches), so a check can say what the
// tool really did to the drawing.
import { armTool, clickAll, enterPlan, selectTool } from "./control-sweep-draw.mjs";
import { savedJob, wait } from "./control-sweep-r4-kit.mjs";

/** The open Sheet's Shapes as the saved job keeps them: id, kind and geometry. */
export async function shapesNow(page) {
  await page.evaluate(() => document.querySelector("#save-plot")?.click());
  await wait(page, 400);
  const job = await savedJob(page);
  const sheets = (job?.sections ?? []).flatMap((section) => section.sheets ?? []);
  const sheet = sheets.find((s) => s.id === job?.lastOpenSheetId) ?? sheets.find((s) => s.number === "B01");
  return (sheet?.shapes ?? []).map((s) => ({ id: s.id, kind: s.geom?.kind, geom: s.geom, style: s.style }));
}

/** Shapes made since `before` (by id), and the ones gone. */
export function shapeDiff(before, after) {
  const was = new Set(before.map((s) => s.id));
  const now = new Set(after.map((s) => s.id));
  const changed = after.filter((s) => was.has(s.id) && JSON.stringify(s.geom) !== JSON.stringify(before.find((b) => b.id === s.id).geom));
  return { made: after.filter((s) => !was.has(s.id)), gone: before.filter((s) => !now.has(s.id)), changed };
}

/** Typed on the canvas, then Enter: AutoCAD's way to start a command. */
export async function typeCommand(page, letters) {
  await page.mouse.move(5, 450);
  await page.keyboard.type(letters, { delay: 40 });
  await wait(page, 150);
  await page.keyboard.press("Enter");
  await wait(page, 350);
}

/** Lines drawn with the Line tool, each from a to b in screen px. Ends with the Select tool. */
export async function drawLines(page, lines) {
  await armTool(page, "line");
  for (const [a, b] of lines) {
    await clickAll(page, [a, b], 150);
    await page.keyboard.press("Escape");
    await wait(page, 150);
    // Esc puts Line down; arm it again for the next one.
    if (lines.length > 1) await armTool(page, "line");
  }
  await selectTool(page);
}

/** B01's plan in Viewport mode, with its middle in screen px. */
export const plan = (page) => enterPlan(page);

/** The screen point of a plan point (inches), through the plan's own SVG matrix. */
export async function screenOf(page, p) {
  return page.evaluate(({ x, y }) => {
    const world = document.querySelector("[data-viewport-world]");
    const svg = world?.ownerSVGElement ?? world;
    const m = world.getScreenCTM();
    const PX = 96;
    void svg;
    return { x: x * PX * m.a + y * PX * m.c + m.e, y: x * PX * m.b + y * PX * m.d + m.f };
  }, { x: p.xIn, y: p.yIn });
}

/** Click a Shape on its own outline, a share of the way along. */
export async function clickShape(page, id, along = 0.37, mods = []) {
  const at = await page.evaluate(({ id, along }) => {
    const mark = document.querySelector(`[data-viewport-world] [data-shape-id="${id}"]`);
    const path = mark?.querySelector("path, line, rect, ellipse, polyline, polygon, circle");
    if (!path || typeof path.getTotalLength !== "function") return null;
    const p = path.getPointAtLength(path.getTotalLength() * along);
    const m = path.getScreenCTM();
    return { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f };
  }, { id, along });
  if (!at) throw new Error(`Shape ${id} is not on the plan`);
  for (const k of mods) await page.keyboard.down(k);
  await page.mouse.click(at.x, at.y);
  for (const k of mods) await page.keyboard.up(k);
  await wait(page, 300);
  return at;
}

/** What the command bar's prompt and the status line say now. */
export const promptText = (page) => page.evaluate(() => [...document.querySelectorAll(".command-bar, [data-command-prompt], .desk-hint")].map((el) => el.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).join(" | ").slice(0, 200));

export const round2 = (n) => Math.round(n * 100) / 100;
