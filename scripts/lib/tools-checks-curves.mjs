// The tools walk's curved pathway checks (`scripts/tools-walk.mjs`): an arc
// segment and a freehand route on the demo office, then a freehand route in
// Viewport mode with the plan zoomed (the plan's own camera).
import { clickAt, dblAt, pathwaysOf, viewportMapper, waitForJob } from "./pathways-kit.mjs";

async function armShape(page, shape) {
  if (!(await page.locator("[data-pathway-kind]").first().isVisible().catch(() => false))) {
    await page.click('[data-flyout="g-elements"]');
    await page.waitForTimeout(150);
    await page.click('[data-dock-group="g-elements"] .dock-menu [data-desk-tool="pathway"]');
    await page.waitForSelector("[data-pathway-kind]", { timeout: 3000 });
  }
  await page.click('[data-pathway-kind="conduit"]');
  await page.click(`[data-pathway-shape="${shape}"]`);
  await page.waitForTimeout(150);
}

async function drag(page, vp, points) {
  const first = vp.at(...points[0]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const pt of points.slice(1)) {
    const at = vp.at(...pt);
    await page.mouse.move(at.x, at.y, { steps: 3 });
  }
  await page.mouse.up();
  await page.waitForTimeout(400);
}

const radius = (pts, c) => pts.map((q) => Math.hypot(q.xIn - c[0], q.yIn - c[1]));

export async function checkCurves(ctx, page, file) {
  await armShape(page, "arc");
  const prompt = await page.textContent("[data-dock-slot]").catch(() => "");
  let vp = await viewportMapper(page);
  // Start, a point on the arc, its end: half a circle of radius 1.5 around (12, 12).
  await clickAt(page, vp, 10.5, 12);
  await clickAt(page, vp, 12, 10.5);
  await ctx.shot(page, "arc-pending");
  await dblAt(page, vp, 13.5, 12);
  let job = await waitForJob(file, (j) => pathwaysOf(j).length === 1);
  const arc = pathwaysOf(job)[0];
  const r = arc ? radius(arc.points, [12, 12]) : [];
  ctx.report("arc-pathway-saved", Boolean(arc) && arc.points.length > 10 && r.every((x) => Math.abs(x - 1.5) < 0.02), { points: arc?.points.length, prompt: (prompt ?? "").replace(/\s+/g, " ").slice(0, 80) });
  await ctx.shot(page, "arc-drawn");

  await armShape(page, "freehand");
  vp = await viewportMapper(page);
  const hand = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = (i / 24) * Math.PI;
    hand.push([16 + 2 * Math.cos(t) + 0.03 * Math.sin(i * 3), 9 - 2 * Math.sin(t)]);
  }
  await drag(page, vp, hand);
  job = await waitForJob(file, (j) => pathwaysOf(j).length === 2);
  const free = pathwaysOf(job)[1];
  const fr = free ? radius(free.points, [16, 9]) : [];
  ctx.report("freehand-pathway-smoothed", Boolean(free) && fr.every((x) => Math.abs(x - 2) < 0.1), { points: free?.points.length, worst: Math.max(...fr.map((x) => Math.abs(x - 2))) });
  await ctx.shot(page, "freehand-drawn");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // Viewport mode: the sheet camera holds still, the plan zooms; the route lands where he drew it.
  vp = await viewportMapper(page);
  const into = vp.at(20, 11);
  await page.mouse.dblclick(into.x, into.y);
  await page.waitForTimeout(400);
  await page.mouse.move(into.x, into.y);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(400);
  const mode = await page.evaluate(() => document.querySelector("[data-desk]")?.getAttribute("data-focus") ?? document.body.textContent?.includes("Viewport"));
  await armShape(page, "freehand");
  vp = await viewportMapper(page);
  const line = [[19, 12], [19.5, 12.4], [20, 12.6], [20.5, 12.4], [21, 12]];
  await drag(page, vp, line);
  job = await waitForJob(file, (j) => pathwaysOf(j).length === 3);
  const zoomed = pathwaysOf(job)[2];
  const ends = zoomed ? [zoomed.points[0], zoomed.points.at(-1)] : [];
  const near = ends.length === 2 && Math.hypot(ends[0].xIn - 19, ends[0].yIn - 12) < 0.05 && Math.hypot(ends[1].xIn - 21, ends[1].yIn - 12) < 0.05;
  ctx.report("viewport-mode-freehand-lands-true", near, { mode, ends });
  await ctx.shot(page, "viewport-freehand");
}
