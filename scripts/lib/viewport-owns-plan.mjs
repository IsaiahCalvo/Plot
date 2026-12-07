// Move plan and old-file strays, for the viewport-owns walk: every unlocked
// Layer moves together, Lock plan holds the PDF still (the same lock the
// Layers panel shows), and a Device an old file left under the frame shows in
// the Markups list and comes back inside with one click.
import { boxInside, deviceBox, deviceNamed, devicesOutside, frameOf, readJob, sheetOf, viewportMapper, waitForJob } from "./viewport-owns-kit.mjs";

const underlayAt = (job) => sheetOf(job).viewport.underlay.placement;
const planLocked = (job) => Boolean(sheetOf(job).layerStates?.some((s) => s.layerId === "layer-underlay" && s.locked));

async function clearPick(page) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
}

/** Drag across the plan while Move plan is on; the job must change. */
async function slide(page, file, dx, dy) {
  const vp = await viewportMapper(page);
  const from = vp.at(30, 21);
  const before = JSON.stringify(readJob(file).devices.map((d) => d.placement));
  const plan = JSON.stringify(underlayAt(readJob(file)));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(from.x + (dx * i) / 10, from.y + (dy * i) / 10);
  await page.mouse.up();
  return waitForJob(file, (j) => JSON.stringify(j.devices.map((d) => d.placement)) !== before || JSON.stringify(underlayAt(j)) !== plan);
}

/** Move plan and Lock plan sit behind the rail's More since the right-rail redesign. */
async function openPageMore(page) {
  if (await page.locator('[data-rail-more-pop="page"]:not([hidden])').count()) return;
  await page.click('[data-rail-more="page"]');
  await page.waitForTimeout(200);
}

export async function checkMovePlan(ctx, page, file) {
  await clearPick(page);
  const start = readJob(file);
  const hasBox = await page.$("[data-move-plan-together]");
  await openPageMore(page);
  await page.click("[data-move-plan]");
  await page.waitForTimeout(200);
  const bar = await page.textContent("[data-edit-crumbs]").catch(() => "");
  ctx.report("move-plan-no-checkbox", !hasBox && !(await page.$("[data-move-plan-together]")) && /Lock plan/.test(bar ?? ""), { bar });
  const moved = await slide(page, file, 40, 20);
  const du = underlayAt(moved).xIn - underlayAt(start).xIn;
  const dd = deviceNamed(moved, "C-1-01").placement.xIn - deviceNamed(start, "C-1-01").placement.xIn;
  ctx.report("move-plan-moves-everything", du > 0.1 && Math.abs(du - dd) < 1e-6, { du, dd });
  await ctx.shot(page, "move-plan-together");
  // Freeze the PDF from the bar, then slide the work over it.
  await page.click("[data-edit-crumbs] [data-plan-lock]");
  const locked = await waitForJob(file, planLocked);
  const second = await slide(page, file, -40, -20);
  const du2 = underlayAt(second).xIn - underlayAt(locked).xIn;
  const dd2 = deviceNamed(second, "C-1-01").placement.xIn - deviceNamed(locked, "C-1-01").placement.xIn;
  const bar2 = await page.textContent("[data-edit-crumbs]").catch(() => "");
  ctx.report("lock-plan-holds-pdf", planLocked(locked) && Math.abs(du2) < 1e-9 && dd2 < -0.1 && /Unlock plan/.test(bar2 ?? ""), { du2, dd2 });
  await page.waitForTimeout(400);
  await ctx.shot(page, "move-plan-locked");
  await page.click("[data-move-plan-done]");
  await page.waitForTimeout(200);
  // The same lock, in the Layers panel.
  await page.click('[data-left-panel="layers"]');
  await page.waitForTimeout(200);
  const row = await page.getAttribute('[data-layer-lock="layer-underlay"]', "aria-pressed").catch(() => null);
  ctx.report("lock-plan-is-the-layer-lock", row === "true", { row });
  await ctx.shot(page, "layers-underlay-locked");
  await page.click('[data-left-panel="layers"]');
  // Undo walks back one move at a time: the work slide, the lock, the first slide.
  await page.keyboard.press("Control+z");
  const back = await waitForJob(file, (j) => Math.abs(deviceNamed(j, "C-1-01").placement.xIn - deviceNamed(locked, "C-1-01").placement.xIn) < 1e-6);
  ctx.report("move-plan-undo-one-step", Math.abs(deviceNamed(back, "C-1-01").placement.xIn - deviceNamed(locked, "C-1-01").placement.xIn) < 1e-6 && planLocked(back));
}

/** Lock plan from the right panel and the plan's right-click menu; a locked plan offers Unlock. */
export async function checkPlanLockMenus(ctx, page, file) {
  await clearPick(page);
  const was = planLocked(readJob(file));
  await openPageMore(page);
  await page.click(".pp-row [data-plan-lock]");
  const flipped = await waitForJob(file, (j) => planLocked(j) !== was);
  const vp = await viewportMapper(page);
  const spot = vp.at(31.5, 22.5);
  await page.mouse.click(spot.x, spot.y, { button: "right" });
  await page.waitForTimeout(250);
  // The plan rows sit in the Plan submenu (KAL-793).
  await page.hover('[data-canvas-sub="plan"]').catch(() => {});
  await page.waitForTimeout(250);
  const menu = await page.textContent('[data-canvas-item="plan-lock"]').catch(() => "");
  await ctx.shot(page, "plan-menu-lock");
  await page.click('[data-canvas-item="plan-lock"]').catch(() => {});
  const back = await waitForJob(file, (j) => planLocked(j) === was);
  const expect = planLocked(flipped) ? "Unlock plan" : "Lock plan";
  ctx.report("plan-lock-panel-and-menu", planLocked(flipped) !== was && (menu ?? "").trim() === expect && planLocked(back) === was, { menu, was });
  await clearPick(page);
}

/** An old file's WAP-1-03 half under the frame: warned in Markups, pulled back in one click, undone in one. */
export async function checkStray(ctx, page, file) {
  const start = readJob(file);
  const strayAtStart = devicesOutside(start).includes("WAP-1-03");
  await page.click('[data-left-panel="markups"]');
  await page.waitForTimeout(300);
  const warning = await page.textContent("[data-strays]").catch(() => "");
  await ctx.shot(page, "markups-stray-warning");
  await page.click("[data-pull-inside]");
  const pulled = await waitForJob(file, (j) => devicesOutside(j).length === 0);
  const inside = boxInside(deviceBox(deviceNamed(pulled, "WAP-1-03")), frameOf(sheetOf(pulled)));
  const gone = !(await page.$("[data-strays]"));
  ctx.report("stray-warned-and-pulled", strayAtStart && /WAP-1-03/.test(warning ?? "") && inside && gone, { warning: (warning ?? "").replace(/\s+/g, " ").slice(0, 120) });
  await ctx.shot(page, "markups-stray-pulled");
  await page.keyboard.press("Control+z");
  const undone = await waitForJob(file, (j) => devicesOutside(j).includes("WAP-1-03"));
  ctx.report("stray-pull-undo", devicesOutside(undone).includes("WAP-1-03"));
  await page.click('[data-left-panel="markups"]');
}

/**
 * The right panel, Survey's way (src/shell/props-fold.ts): not pinned, it floats and folds to its
 * header with nothing picked, a pick opens it, and the plan never moves for either. Pinned, it docks
 * and stays open on an empty click.
 */
export async function checkPropsPanel(ctx, page) {
  const state = () => page.evaluate(() => {
    const frame = document.querySelector("[data-app-frame]");
    const desk = document.querySelector("[data-desk]:not(.sp-desk)");
    return {
      floating: Boolean(frame?.classList.contains("is-props-idle")),
      shut: Boolean(frame?.classList.contains("is-props-shut")),
      deskWidth: desk ? Math.round(desk.getBoundingClientRect().width) : null,
    };
  });
  const vp = await viewportMapper(page);
  const device = vp.at(18.18, 10.6);
  const empty = vp.at(31.5, 22.8);
  const start = await state();
  await page.mouse.click(device.x, device.y);
  await page.waitForTimeout(200);
  const picked = await state();
  await page.mouse.click(empty.x, empty.y);
  await page.waitForTimeout(250);
  const cleared = await state();
  ctx.report("props-opens-on-pick-folds-otherwise", start.floating && !picked.shut && cleared.shut && picked.deskWidth === cleared.deskWidth, { start, picked, cleared });
  const pin = await page.$("[data-props-pin]");
  if (pin && (await pin.isVisible())) {
    await pin.click();
    await page.waitForTimeout(300);
    const pinned = await state();
    await page.mouse.click(empty.x, empty.y);
    await page.waitForTimeout(250);
    const pinnedEmpty = await state();
    await page.click("[data-props-pin]");
    await page.waitForTimeout(300);
    ctx.report("props-pinned-stays-open", !pinned.floating && !pinned.shut && !pinnedEmpty.shut, { pinned, pinnedEmpty });
  }
  await ctx.shot(page, "props-folded-after-empty-click");
  await page.keyboard.press("Escape");
}
