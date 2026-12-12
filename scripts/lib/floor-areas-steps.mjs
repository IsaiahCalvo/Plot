// The floor areas walk's steps (scripts/floor-areas-walk.mjs, KAL-719).

/** Where a point of the plan (Viewport inches) is on the screen now: a probe in the plan's world, read and removed. */
export function planToClient(page, xIn, yIn) {
  return page.evaluate(([x, y]) => {
    const world = document.querySelector("[data-desk] [data-viewport-world]");
    const probe = document.createElement("div");
    probe.style.cssText = `position:absolute;left:${x * 96}px;top:${y * 96}px;width:0;height:0`;
    world.append(probe);
    const r = probe.getBoundingClientRect();
    probe.remove();
    return { x: r.left, y: r.top };
  }, [xIn, yIn]);
}

/** A press, a drag in steps and a release, as a hand does it. */
export async function drag(page, from, to, steps = 8) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}

const center = async (page, selector) => {
  const box = await page.locator(selector).first().boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
};

/** Draw a new area round two plan points with the rail's button. */
export async function drawArea(page, a, b) {
  await page.click("[data-floor-area-draw]");
  await page.waitForSelector("[data-floor-area-picker]");
  await drag(page, await planToClient(page, ...a), await planToClient(page, ...b));
  await page.waitForTimeout(400);
}

/** Type into an area's field in the right rail and press Enter. */
async function typeField(page, edit, index, value) {
  const field = page.locator(`[data-floor-areas] [data-pp-edit="${edit}"]`).nth(index);
  await field.click();
  await field.fill(value);
  await field.press("Enter");
  await page.waitForTimeout(300);
}

export async function checkDraw(ctx, page, job) {
  const rail = await page.locator("[data-floor-areas]").innerText().catch(() => "");
  ctx.report("rail-shows-floors-section", /Floors on this Page/.test(rail) && /several floor plans/.test(rail), { rail: rail.slice(0, 160) });
  await drawArea(page, [0.5, 3], [12, 14]);
  const one = await job.until(() => job.areas().length === 1);
  const area = job.areas()[0];
  ctx.report("draw-adds-area-on-page-floor", one && area.buildingFloor === 1 && Math.abs(area.xIn - 0.5) < 0.05 && Math.abs(area.widthIn - 11.5) < 0.05 && Math.abs(area.yIn - 3) < 0.05, { area });
  const tag = await page.locator(".floor-area-tag").first().innerText().catch(() => "");
  ctx.report("desk-tag-names-floor", tag === "Floor 1", { tag });
  ctx.report("new-area-picked-in-rail", (await page.locator("[data-floor-area-row].is-picked").count()) === 1);
  // In Sheet mode the picked box shows no grabbers: they work only in Viewport mode.
  ctx.report("sheet-mode-hides-grabbers", (await page.locator(".floor-area-handle:visible").count()) === 0);
  await ctx.shot(page, "drawn");
  // Esc cancels a draw; a click with no drag adds nothing.
  await page.click("[data-floor-area-draw]");
  await page.waitForSelector("[data-floor-area-picker]");
  await page.keyboard.press("Escape");
  ctx.report("esc-cancels-draw", (await page.locator("[data-floor-area-picker]").count()) === 0 && job.areas().length === 1);
  const spot = await planToClient(page, 25, 15);
  await page.click("[data-floor-area-draw]");
  await page.waitForSelector("[data-floor-area-picker]");
  await page.mouse.click(spot.x, spot.y);
  await page.waitForTimeout(400);
  const say = await page.evaluate(() => document.body.innerText.includes("Drag a larger box"));
  ctx.report("click-without-drag-adds-nothing", job.areas().length === 1 && say, { say });
}

export async function checkFields(ctx, page, job) {
  await typeField(page, "area-floor", 0, "P1");
  ctx.report("floor-field-sets-floor", await job.until(() => job.areas()[0].buildingFloor === -1));
  ctx.report("device-in-area-takes-floor", await job.until(() => job.floorOf(4) === -1 && job.floorOf(20) === 1), { left: job.floorOf(4), right: job.floorOf(20) });
  await typeField(page, "area-floor", 0, "");
  const refused = await page.locator('[data-floor-areas] [data-pp-edit="area-floor"][aria-invalid="true"]').count();
  ctx.report("empty-floor-refused", refused === 1 && job.areas()[0].buildingFloor === -1, { refused });
  await typeField(page, "area-floor", 0, "P1");
  await typeField(page, "area-building", 0, "  Burke  ");
  await typeField(page, "area-name", 0, "Basement Floor Plan");
  const named = await job.until(() => job.areas()[0].building === "Burke" && job.areas()[0].name === "Basement Floor Plan");
  ctx.report("building-and-name-saved-trimmed", named, { area: job.areas()[0] });
  const tag = await page.locator(".floor-area-tag").first().innerText();
  ctx.report("desk-tag-shows-name", tag === "Basement Floor Plan (Level P1, Burke)", { tag });
  // Out of the field, Ctrl+Z takes the name back as one step, and Ctrl+Y puts it back.
  await page.locator("[data-desk]").click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Control+z");
  ctx.report("undo-takes-back-one-field", await job.until(() => !job.areas()[0].name && job.areas()[0].building === "Burke"), { area: job.areas()[0] });
  await page.keyboard.press("Control+y");
  ctx.report("redo-puts-it-back", await job.until(() => job.areas()[0].name === "Basement Floor Plan"));
  await ctx.shot(page, "fields");
}

const styleOf = (page, selector, prop) => page.locator(selector).first().evaluate((el, p) => getComputedStyle(el)[p], prop);

/** Viewport mode: double-click open plan, away from the areas and the Devices. */
async function enterPlan(page) {
  if (await page.locator(".viewport-hit.is-live").count()) return;
  const spot = await planToClient(page, 26, 18);
  await page.mouse.dblclick(spot.x, spot.y);
  await page.waitForSelector(".viewport-hit.is-live");
  await page.waitForTimeout(300);
}

export async function checkMoveResize(ctx, page, job) {
  await enterPlan(page);
  const tag = ".floor-area-tag";
  // Hover, then press: each a look of its own, and a click that does not move writes nothing.
  const rest = await styleOf(page, tag, "backgroundColor");
  const at = await center(page, tag);
  await page.mouse.move(at.x, at.y);
  await page.waitForTimeout(250);
  const hover = await styleOf(page, tag, "backgroundColor");
  const cursor = await styleOf(page, tag, "cursor");
  await page.mouse.down();
  await page.waitForTimeout(100);
  const pressed = await styleOf(page, tag, "backgroundColor");
  await page.mouse.up();
  const before = job.areas()[0];
  ctx.report("tag-hover-and-press-states", rest !== hover && hover !== pressed && pressed !== rest && cursor === "grab", { rest, hover, pressed, cursor });
  // The pick lands on the release.
  ctx.report("release-picks-area", await page.locator(".floor-area.is-picked").count() === 1);
  await page.waitForTimeout(300);
  ctx.report("click-writes-nothing", JSON.stringify(job.areas()[0]) === JSON.stringify(before));
  // Move the area off the left camera: it takes the Page's floor. Undo brings both back.
  const a = await planToClient(page, 0, 0);
  const b = await planToClient(page, 5, 0);
  const grab = await center(page, tag);
  await drag(page, grab, { x: grab.x + (b.x - a.x), y: grab.y });
  const moved = await job.until(() => Math.abs(job.areas()[0].xIn - 5.5) < 0.05);
  ctx.report("drag-tag-moves-area", moved && job.floorOf(4) === 1, { area: job.areas()[0], left: job.floorOf(4) });
  await page.keyboard.press("Control+z");
  ctx.report("undo-move-one-step", await job.until(() => Math.abs(job.areas()[0].xIn - 0.5) < 0.05 && job.floorOf(4) === -1), { area: job.areas()[0] });
  // Esc in a drag puts it back and writes nothing.
  const grab2 = await center(page, tag);
  await page.mouse.move(grab2.x, grab2.y);
  await page.mouse.down();
  await page.mouse.move(grab2.x + 120, grab2.y + 40, { steps: 6 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.waitForTimeout(300);
  ctx.report("esc-in-drag-puts-back", Math.abs(job.areas()[0].xIn - 0.5) < 0.05);
  // Resize by the bottom right grabber.
  if (!(await page.locator(".floor-area.is-picked").count())) await page.click(tag);
  const corner = await center(page, '[data-floor-area-resize="br"]');
  await drag(page, corner, { x: corner.x + (b.x - a.x) / 2.5, y: corner.y });
  ctx.report("grabber-resizes-area", await job.until(() => Math.abs(job.areas()[0].widthIn - 13.5) < 0.1), { area: job.areas()[0] });
  // Arrows nudge the picked area; one undo takes the burst back.
  const x0 = job.areas()[0].xIn;
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  ctx.report("arrows-nudge", await job.until(() => job.areas()[0].xIn > x0), { from: x0, to: job.areas()[0].xIn });
  await page.keyboard.press("Control+z");
  ctx.report("nudge-burst-one-undo", await job.until(() => Math.abs(job.areas()[0].xIn - x0) < 1e-6), { to: job.areas()[0].xIn });
}

export async function checkOverlapRemove(ctx, page, job) {
  // A small area drawn inside the basement: the camera in both takes the smaller one's floor.
  await drawArea(page, [3, 4], [6, 7]);
  await job.until(() => job.areas().length === 2);
  await typeField(page, "area-floor", 1, "2");
  ctx.report("smaller-overlapping-area-wins", await job.until(() => job.floorOf(4) === 2), { left: job.floorOf(4) });
  const counts = await page.locator("[data-floor-areas] .fa-count").allInnerTexts();
  ctx.report("rail-counts-devices", counts.join("|") === "0 Devices|1 Device", { counts });
  await ctx.shot(page, "two-areas");
  // Pick the small one on the plan and press Delete.
  await enterPlan(page);
  await page.locator(".floor-area-tag").nth(1).click();
  await page.keyboard.press("Delete");
  ctx.report("delete-removes-picked-area", await job.until(() => job.areas().length === 1 && job.floorOf(4) === -1), { areas: job.areas().length, left: job.floorOf(4) });
  // The rail's remove button takes the last one off; the camera goes back to the Page's floor.
  await page.click("[data-floor-area-remove]");
  ctx.report("rail-remove-takes-area-off", await job.until(() => job.areas().length === 0 && job.floorOf(4) === 1));
  await page.locator("[data-desk]").click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  ctx.report("undo-brings-both-back", await job.until(() => job.areas().length === 2 && job.floorOf(4) === 2), { areas: job.areas().length });
}

export async function checkReload(ctx, page, job, reopen) {
  await reopen();
  const shown = await page.locator(".floor-area").count();
  const rows = await page.locator("[data-floor-area-row]").count();
  ctx.report("reload-keeps-areas", shown === 2 && rows === 2 && job.areas().length === 2, { shown, rows });
  await enterPlan(page);
  await page.locator(".floor-area-tag").first().click();
  await page.waitForTimeout(300);
  await ctx.shot(page, "after-reload-picked");
}
