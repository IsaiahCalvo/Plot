// The tools walk's checks (`scripts/tools-walk.mjs`): paint per tool, Tool sets,
// and the cable max run warning, done the way Isaiah would in the browser.
import { clickAt, dblAt, readJob, sheetOf, viewportMapper, waitForJob } from "./pathways-kit.mjs";

export async function armTool(page, tool) {
  // While a command runs the command bar stands in for the dock; Esc brings it back.
  if (!(await page.locator(".dock").isVisible().catch(() => false))) await page.keyboard.press("Escape");
  const face = page.locator(`.dock-grid [data-desk-tool="${tool}"]`).first();
  if (await face.isVisible().catch(() => false)) {
    await face.click();
  } else {
    await page.evaluate((t) => document.querySelector(`[data-desk-tool="${t}"]`)?.click(), tool);
  }
  await page.waitForTimeout(200);
}

export function panelText(page) {
  return page.textContent("[data-selection-section]").then((t) => (t ?? "").replace(/\s+/g, " ").trim());
}

async function settings(ctx) {
  return (await (await fetch(`${ctx.baseUrl}/api/tool-settings`)).json()).settings;
}

async function waitSettings(ctx, done, ms = 3000) {
  const until = Date.now() + ms;
  let now = await settings(ctx);
  while (!done(now) && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 150));
    now = await settings(ctx);
  }
  return now;
}

function shapesOf(file) {
  return sheetOf(readJob(file))?.shapes ?? [];
}

/** Line goes red and heavy; Rectangle keeps its own; both survive a reload; a new Line draws red. */
export async function checkPaint(ctx, page, file) {
  await armTool(page, "line");
  const text = await panelText(page);
  ctx.report("next-shape-shows-color", /Next shape/.test(text) && /Color/.test(text), { text: text.slice(0, 120) });
  await page.click('[data-next-paint="color"][data-value="#d32f2f"]');
  await page.selectOption('select[data-next-paint="weight"]', "0.03");
  await page.waitForTimeout(200);
  const saved = await waitSettings(ctx, (s) => s.paint?.line?.stroke?.weightIn === 0.03);
  ctx.report("line-paint-saved", saved.paint?.line?.stroke?.color === "#d32f2f" && saved.paint.line.stroke.weightIn === 0.03, { line: saved.paint?.line });
  await ctx.shot(page, "line-paint");
  await armTool(page, "rectangle");
  const rectOn = await page.getAttribute('[data-next-paint="color"][data-value="#16324f"]', "aria-pressed");
  ctx.report("rectangle-keeps-its-own", rectOn === "true", { rectOn });
  await armTool(page, "line");
  const lineOn = await page.getAttribute('[data-next-paint="color"][data-value="#d32f2f"]', "aria-pressed");
  ctx.report("line-remembers-red", lineOn === "true", { lineOn });
  const before = shapesOf(file).length;
  const vp = await viewportMapper(page);
  await clickAt(page, vp, 10, 12);
  await clickAt(page, vp, 14, 12);
  const job = await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).length > before);
  const drawn = (sheetOf(job)?.shapes ?? []).at(-1);
  ctx.report("line-draws-red", drawn?.stroke?.color === "#d32f2f" && drawn?.stroke?.weightIn === 0.03, { stroke: drawn?.stroke });
  await page.keyboard.press("Escape");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(500);
  await armTool(page, "line");
  const afterReload = await page.getAttribute('[data-next-paint="color"][data-value="#d32f2f"]', "aria-pressed");
  ctx.report("line-red-after-reload", afterReload === "true", { afterReload });
  await page.keyboard.press("Escape");
}

/** Lock to 45° in the Snap menu: a near-diagonal Line lands on 45°, and the choice is kept. */
export async function checkPolar(ctx, page, file) {
  await page.click('[data-flyout="snap"]');
  await page.waitForTimeout(200);
  await ctx.shot(page, "snap-menu");
  await page.click("[data-polar-toggle]");
  const s = await waitSettings(ctx, (x) => x.polarLock === true);
  ctx.report("polar-lock-saved", s.polarLock === true, {});
  await page.keyboard.press("Escape");
  await armTool(page, "line");
  const before = shapesOf(file).length;
  const vp = await viewportMapper(page);
  await clickAt(page, vp, 10, 12);
  await clickAt(page, vp, 12, 14.1);
  const job = await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).length > before);
  const g = (sheetOf(job)?.shapes ?? []).at(-1)?.geom;
  const angle = g ? (Math.atan2(g.b.yIn - g.a.yIn, g.b.xIn - g.a.xIn) * 180) / Math.PI : null;
  ctx.report("near-diagonal-locks-45", angle !== null && Math.abs(angle - 45) < 0.01, { angle });
  await ctx.shot(page, "diagonal-45");
  // Off again: the same press stays where it was put.
  await page.keyboard.press("Escape");
  await page.click('[data-flyout="snap"]');
  await page.click("[data-polar-toggle]");
  const off = await waitSettings(ctx, (x) => !x.polarLock);
  await page.keyboard.press("Escape");
  await armTool(page, "line");
  const count = shapesOf(file).length;
  await clickAt(page, vp, 10, 9);
  await clickAt(page, vp, 12, 11.1);
  const job2 = await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).length > count);
  const g2 = (sheetOf(job2)?.shapes ?? []).at(-1)?.geom;
  const free = g2 ? (Math.atan2(g2.b.yIn - g2.a.yIn, g2.b.xIn - g2.a.xIn) * 180) / Math.PI : null;
  ctx.report("off-leaves-it-free", !off.polarLock && free !== null && Math.abs(free - 45) > 0.5, { free });
}

export { clickAt, dblAt, viewportMapper, waitForJob, readJob, sheetOf, settings, waitSettings };
