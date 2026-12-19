// The Tools 2 walk's cloud and callout checks: a cloud border on a rectangle,
// a polygon and a circle, set from the panel, kept through a reload, undone in
// one step; a line has no Border row; a callout gets one bend point by dragging
// the ghost grip on its leader, and a bend dragged into the box draws straight.
import { openJob } from "./oss-walk-kit.mjs";
import { clickAt, readJob, sheetOf, viewportMapper, waitForJob } from "./pathways-kit.mjs";
import { armTool, panelText } from "./tools-checks.mjs";
import { settle } from "./tools2-kit.mjs";

const shapes = (file) => sheetOf(readJob(file))?.shapes ?? [];

async function dragIn(page, vp, from, to) {
  const a = vp.at(...from);
  const b = vp.at(...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await settle(page, 400);
}

/** Pick the Shape whose edge passes through this Viewport point and set its Border. */
async function setBorder(page, vp, at, value) {
  await armTool(page, "select");
  await page.keyboard.press("Escape");
  await settle(page, 250);
  for (let tries = 0; tries < 3 && !(await page.locator("[data-pp-border]").count()); tries += 1) {
    await page.keyboard.press("Escape");
    await clickAt(page, vp, ...at);
    await page.waitForSelector("[data-pp-border]", { timeout: 2500 }).catch(() => {});
  }
  const select = page.locator("[data-pp-border]");
  if (!(await select.count())) return false;
  await select.selectOption(value);
  await settle(page, 400);
  return true;
}

/** Cubic commands in the visible stroke of a Shape on the desk. */
const curveCount = (page, id) =>
  page.evaluate((sid) => {
    const g = document.querySelector(`.shape-mark[data-shape-id="${CSS.escape(sid)}"] .shape-stroke`);
    return (g?.getAttribute("d") ?? "").split("C").length - 1;
  }, id);

export async function checkCloud(ctx, page, file) {
  await page.waitForSelector(".dock-grid [data-desk-tool]", { timeout: 10000 }).catch(() => {});
  await settle(page, 500);
  let vp = await viewportMapper(page);
  // The first arm right after the page opens can miss: try the rectangle up to three times.
  for (let tries = 0; tries < 3 && shapes(file).length === 0; tries += 1) {
    await page.keyboard.press("Escape");
    await armTool(page, "rectangle");
    await dragIn(page, vp, [3, 3], [7, 6]);
    await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).length === 1, 2500);
  }
  await armTool(page, "polygon");
  for (const pt of [[9, 3], [13, 3.4], [11.6, 4.8], [12.6, 6.6], [9.3, 6.2]]) {
    await clickAt(page, vp, ...pt);
    await settle(page, 200);
  }
  await clickAt(page, vp, 9, 3);
  const two = await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).length === 2, 2500);
  if ((sheetOf(two)?.shapes ?? []).length < 2) await page.keyboard.press("Enter");
  await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).length === 2);
  await settle(page, 300);
  await page.keyboard.press("Escape");
  await armTool(page, "circle");
  // Center, then a point on the circle: two clicks.
  await clickAt(page, vp, 17, 5);
  await settle(page, 200);
  await clickAt(page, vp, 18.6, 5);
  await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).length === 3);
  await armTool(page, "line");
  await dragIn(page, vp, [3, 9], [7, 9]);
  await page.keyboard.press("Escape");
  let list = shapes(file);
  ctx.report("four-shapes-drawn", list.length === 4, { kinds: list.map((s) => `${s.geom.kind}${s.geom.closed ? "-closed" : ""}`) });

  const rect = await setBorder(page, vp, [3, 4.5], "cloud");
  const poly = await setBorder(page, vp, [9.15, 4.6], "cloud");
  const ring = shapes(file).find((s) => s.geom.kind === "circle")?.geom;
  const circle = ring ? await setBorder(page, vp, [ring.cx - ring.r, ring.cy], "cloud") : false;
  await page.keyboard.press("Escape");
  await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).filter((s) => s.border === "cloud").length === 3);
  list = shapes(file);
  const clouded = list.filter((s) => s.border === "cloud").map((s) => s.geom.kind);
  ctx.report("cloud-border-on-rect-polygon-circle", rect && poly && circle && clouded.length === 3, { clouded });
  const curves = [];
  for (const s of list) curves.push(await curveCount(page, s.id));
  ctx.report("desk-draws-scallops", curves.slice(0, 3).every((n) => n > 20) && curves[3] === 0, { curves });
  await ctx.shot(page, "cloud-borders");

  // A line has no Border row.
  await armTool(page, "select");
  await clickAt(page, vp, 5, 9);
  ctx.report("line-has-no-border-row", (await page.locator("[data-pp-border]").count()) === 0 && /Stroke/.test(await panelText(page)), {});
  await page.keyboard.press("Escape");

  // Kept through a reload.
  await openJob(page, ctx.baseUrl);
  vp = await viewportMapper(page);
  const again = [];
  for (const s of shapes(file)) again.push(await curveCount(page, s.id));
  ctx.report("clouds-kept-after-reload", again.filter((n) => n > 20).length === 3, { again });

  // One undo takes the last one back to a plain line.
  await setBorder(page, vp, [3, 4.5], "line");
  await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).filter((s) => s.border === "cloud").length === 2);
  await page.focus("[data-desk='sheet']");
  await page.keyboard.press("Control+z");
  const back = await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).filter((s) => s.border === "cloud").length === 3);
  ctx.report("undo-brings-cloud-back", (sheetOf(back)?.shapes ?? []).filter((s) => s.border === "cloud").length === 3, {});
  await ctx.shot(page, "cloud-after-undo");
}

export async function checkCallout(ctx, page, file) {
  const vp = await viewportMapper(page);
  await armTool(page, "callout");
  await clickAt(page, vp, 4, 12);
  await clickAt(page, vp, 8, 9);
  await clickAt(page, vp, 10.5, 9.8);
  await settle(page, 300);
  await page.keyboard.type("SEE NOTE 4");
  await page.keyboard.press("Escape");
  await settle(page, 400);
  let job = await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).some((s) => s.geom.kind === "callout"));
  let callout = (sheetOf(job)?.shapes ?? []).find((s) => s.geom.kind === "callout");
  ctx.report("callout-drawn", Boolean(callout), { geom: callout?.geom });
  await armTool(page, "select");
  await clickAt(page, vp, 9, 9.4);
  await settle(page, 300);
  // The ghost grip sits on the middle of the leader; drag it out to bend the line.
  const ghost = page.locator(`[data-handle="m0"][data-handle-shape="${callout.id}"]`).first();
  const box = await ghost.boundingBox();
  const to = vp.at(5, 8.6);
  ctx.report("leader-has-ghost-grip", Boolean(box), {});
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    await settle(page, 500);
  }
  job = await waitForJob(file, (j) => (sheetOf(j)?.shapes ?? []).some((s) => s.geom.kind === "callout" && s.geom.knee));
  callout = (sheetOf(job)?.shapes ?? []).find((s) => s.geom.kind === "callout");
  const knee = callout?.geom.knee;
  ctx.report("drag-bends-the-leader", Boolean(knee) && Math.hypot(knee.xIn - 5, knee.yIn - 8.6) < 0.1, { knee });
  const bends = await page.evaluate((sid) => [...document.querySelectorAll(`.shape-mark[data-shape-id="${CSS.escape(sid)}"] path.shape-stroke`)].map((p) => (p.getAttribute("d") ?? "").split("L").length - 1), callout.id);
  ctx.report("desk-draws-two-legs", bends.includes(2), { bends });
  await ctx.shot(page, "callout-bent");

  // Drag the bend into the box: it draws straight again.
  const grip = page.locator(`[data-handle="v1"][data-handle-shape="${callout.id}"]`).first();
  const gb = await grip.boundingBox();
  const inBox = vp.at(9, 9.4);
  if (gb) {
    await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
    await page.mouse.down();
    await page.mouse.move(inBox.x, inBox.y, { steps: 8 });
    await page.mouse.up();
    await settle(page, 500);
  }
  const straight = await page.evaluate((sid) => [...document.querySelectorAll(`.shape-mark[data-shape-id="${CSS.escape(sid)}"] path.shape-stroke`)].map((p) => (p.getAttribute("d") ?? "").split("L").length - 1), callout.id);
  ctx.report("bend-in-box-draws-straight", straight.includes(1) && !straight.includes(2), { straight });
  await ctx.shot(page, "callout-knee-in-box");
}
