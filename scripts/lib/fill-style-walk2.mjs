// Hatches, scale and angle, refusals, multi-select, undo, reload: the rest of fill-style-look.mjs.
import { armTool, drawRoom, selectTool } from "./control-sweep-draw.mjs";
import { pickType, shapesNow, typeField } from "./fill-style-walk.mjs";

const rail = ".region-right-rail";
const fieldError = (page) => page.locator(`${rail} .fs-error`).first().textContent().catch(() => "");

export default async function more(t) {
  const { page, check, shot, wait, c, rect } = t;
  const fillOf = async (id) => (await shapesNow(page)).find((s) => s.id === id)?.fill;

  await pickType(page, "BRICK");
  let fill = await fillOf(rect);
  check(fill?.kind === "hatch" && fill.pattern === "BRICK" && fill.color === "#1e6fd9", `Brick keeps the blue (${JSON.stringify(fill)})`);
  check(await page.locator(`[data-shape-id="${rect}"] [data-fill-pattern="BRICK"]`).count() === 1, "the desk draws brick lines");
  check(await page.locator(`${rail} [data-fs-scale]`).isVisible(), "Scale and Angle appear for a hatch");
  await shot("brick");
  await page.locator(`${rail} [data-fs-type]`).first().click();
  await page.waitForSelector(".fs-type-menu");
  await shot("type-menu");
  await page.keyboard.press("Escape");

  await typeField(page, "scale", "0");
  check(/more than 0/.test(await fieldError(page)), `scale 0 is refused in words ("${await fieldError(page)}")`);
  await typeField(page, "scale", "500");
  check(/too big/.test(await fieldError(page)), "scale 500 is refused");
  await typeField(page, "scale", "1.5");
  await typeField(page, "angle", "30");
  fill = await fillOf(rect);
  check(fill?.scale === 1.5 && fill?.angleDeg === 30, `scale 1.5 and angle 30 stick (${fill?.scale}, ${fill?.angleDeg})`);
  await shot("brick-scaled");

  // Undo takes back one step at a time; redo puts it back.
  await page.keyboard.press("Control+z");
  await wait(600);
  check((await fillOf(rect))?.angleDeg === 0, "Ctrl+Z takes back the angle alone");
  await page.keyboard.press("Control+Shift+z");
  await wait(600);
  check((await fillOf(rect))?.angleDeg === 30, "redo puts it back");

  // A room of walls, a line, and the rectangle: one pick, one step.
  await page.keyboard.press("Escape");
  const room = await drawRoom(page, { x: c.x + 380, y: c.y + 120 });
  // Pick the four walls, make them 3 ft thick so a hatch has room to show at 3/64", and hatch them in the wall panel.
  const mids = room.map((p, i) => ({ x: p.x * 0.7 + room[(i + 1) % 4].x * 0.3, y: p.y * 0.7 + room[(i + 1) % 4].y * 0.3 }));
  const thick = page.locator(`${rail} [data-wall-edit="thickness"]`).first();
  for (const m of mids) {
    await page.mouse.click(m.x, m.y);
    await wait(400);
    // A Device on the wall takes the click first; that wall keeps its thickness.
    if (!(await thick.isVisible().catch(() => false))) {
      await page.keyboard.press("Escape");
      continue;
    }
    await thick.fill("3'");
    await thick.press("Enter");
    await wait(500);
  }
  if (!(await thick.isVisible().catch(() => false))) await page.mouse.click(mids[0].x, mids[0].y);
  await wait(400);
  check(await thick.isVisible().catch(() => false), "a wall opens the wall panel");
  check(await page.locator(`${rail} [data-fs-type]`).isVisible(), "the wall panel has the same Fill row");
  await shot("walls-solid");
  await pickType(page, "ANSI31");
  const wallId = (await page.locator(`${rail} [data-fs-type]`).first().getAttribute("data-fs-ids")) ?? "";
  const wallFill = (await shapesNow(page)).find((s) => s.id === wallId.split(",")[0])?.fill;
  check(wallFill?.kind === "hatch" && wallFill.color === "#131313", `the walls hatch in wall ink, not the poche gray (${JSON.stringify(wallFill)})`);
  await shot("walls-hatched");
  await page.keyboard.press("Escape");
  await armTool(page, "line");
  await page.mouse.click(c.x - 420, c.y + 40);
  await page.mouse.click(c.x - 260, c.y + 40);
  await wait(300);
  await selectTool(page);
  await page.keyboard.press("Control+a");
  await wait(600);
  const picked = await page.locator(`${rail} [data-fs-type]`).first().getAttribute("data-fs-ids");
  const walls = (await shapesNow(page)).filter((s) => s.geom.kind === "wall").map((s) => s.id);
  check(walls.length >= 4 && walls.every((id) => picked?.includes(id)), "Select all puts every wall in the Fill row");
  await shot("mixed-pick");
  await pickType(page, "ANSI37");
  const after = await shapesNow(page);
  const hatched = after.filter((s) => s.fill?.pattern === "ANSI37").map((s) => s.geom.kind);
  check(hatched.includes("wall") && hatched.includes("rectangle"), `one pick hatches the walls and the rectangle (${[...new Set(hatched)].join(", ")})`);
  check(after.filter((s) => s.geom.kind === "line").every((s) => !s.fill), "the line takes no fill");
  check(await page.locator('[data-wall-fill="hatch"]').count() > 0, "the walls draw their hatch");
  await shot("all-hatched");
  await page.keyboard.press("Control+z");
  await wait(700);
  check((await shapesNow(page)).every((s) => s.fill?.pattern !== "ANSI37"), "one Ctrl+Z takes the whole change back");
  await page.keyboard.press("Control+Shift+z");
  await wait(700);

  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await fillOf(rect))?.pattern === "ANSI37", "the fill is still there after reload");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(wide <= 0, `no sideways scroll (${wide}px)`);
  await shot("after-reload");
  const { default: issue } = await import("./fill-style-walk3.mjs");
  await issue(t);
}
