// The match line half of the walk: draw one on B01 pointing at B02, rename
// B02, move it to another Section (its Drawing Number changes), turn the line
// 90 degrees, click its label, undo and redo, delete the target.
import { armFromAnnotate, clickPaper, labelTexts, matchLines, openSheet, readJob, toScreen, waitForJob } from "./match-lines-kit.mjs";

/** Paper points of the walk's line: down the plan's west corridor, 17 in long. */
const A = { xIn: 12, yIn: 3 };
const B = { xIn: 12, yIn: 20 };

const shotLabel = async (ctx, page, name, at = A, size = 140) => {
  const p = await toScreen(page, at.xIn, at.yIn + 0.9);
  await ctx.shot(page, name, { clip: { x: Math.max(0, p.x - size / 2), y: Math.max(0, p.y - size / 2), width: size, height: size } });
};

const pickLine = (page) => clickPaper(page, A.xIn, 11.5);
const panelTarget = (page) => page.evaluate(() => document.querySelector("[data-match-target]")?.selectedOptions?.[0]?.textContent ?? null);
const undo = (page) => page.keyboard.press("Control+z");
const redo = (page) => page.keyboard.press("Control+Shift+z");

export async function checkDraw(ctx, page, file) {
  await openSheet(page, "B1");
  await armFromAnnotate(page, "matchline");
  const next = await page.evaluate(() => document.querySelector("[data-match-next]")?.selectedOptions?.[0]?.textContent ?? null);
  ctx.report("armed-panel-names-next-sheet", /^B02 · /.test(next ?? ""), { next });
  await ctx.shot(page, "armed");
  const a = await toScreen(page, A.xIn, A.yIn);
  const b = await toScreen(page, B.xIn, B.yIn);
  await page.mouse.click(a.x, a.y);
  await page.mouse.move(b.x, b.y, { steps: 5 });
  await page.mouse.click(b.x, b.y);
  const job = await waitForJob(file, (j) => matchLines(j).length === 1);
  const line = matchLines(job)[0];
  ctx.report("draws-on-b01-pointing-at-b02", line?.geom.targetSheetId === "B2" && Math.abs(line.stroke.weightIn - 1 / 72) < 1e-9, { geom: line?.geom, stroke: line?.stroke });
  const labels = await labelTexts(page);
  ctx.report("label-at-each-end", labels.length === 2 && labels.every((t) => t === "MATCH LINE — SEE B02"), { labels });
  ctx.report("panel-picks-b02", /^B02 · /.test((await panelTarget(page)) ?? ""), { target: await panelTarget(page) });
  await ctx.shot(page, "drawn");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  await shotLabel(ctx, page, "label-vertical");
}

export async function checkRename(ctx, page, file) {
  await page.click('[data-sheet-tabs] [data-sheet-tab="B2"]', { button: "right" });
  await page.click('[data-sheet-item="rename"]');
  await page.fill("input.sheet-tab-rename", "Second Floor East");
  await page.keyboard.press("Enter");
  await waitForJob(file, (j) => j.sections.some((s) => s.sheets.some((sh) => sh.titleBlock.drawingTitle === "Second Floor East")));
  await openSheet(page, "B1");
  await pickLine(page);
  const target = await panelTarget(page);
  const labels = await labelTexts(page);
  ctx.report("rename-keeps-number-and-shows-new-title", target === "B02 · Second Floor East" && labels.every((t) => t.endsWith("SEE B02")), { target, labels });
  await ctx.shot(page, "after-rename-panel");
}

export async function checkRenumber(ctx, page, file) {
  // Move B02 to Section C: it takes the next free number there, and the label follows it.
  await page.click('[data-sheet-tabs] [data-sheet-tab="B2"]', { button: "right" });
  await page.selectOption("[data-sheet-section]", "C");
  const job = await waitForJob(file, (j) => matchLines(j)[0]?.geom.targetSheetId?.startsWith("C"));
  const id = matchLines(job)[0]?.geom.targetSheetId;
  await openSheet(page, "B1");
  const labels = await labelTexts(page);
  ctx.report("label-follows-new-drawing-number", Boolean(id?.startsWith("C")) && labels.every((t) => t === `MATCH LINE — SEE ${id.replace(/^C(\d)$/, "C0$1")}`), { id, labels });
  await shotLabel(ctx, page, "label-after-move");
  await undo(page);
  const back = await waitForJob(file, (j) => matchLines(j)[0]?.geom.targetSheetId === "B2");
  await openSheet(page, "B1");
  ctx.report("undo-move-points-back-at-b02", matchLines(back)[0]?.geom.targetSheetId === "B2", { labels: await labelTexts(page) });
}

export async function checkRotate(ctx, page, file) {
  await openSheet(page, "B1");
  await pickLine(page);
  const before = matchLines(readJob(file))[0].geom;
  // AutoCAD's Rotate from the dock with the line picked: the center, then type 90.
  const at = await toScreen(page, A.xIn, 11.5);
  await page.click('.dock-grid [data-desk-tool="rotate"]');
  await page.waitForTimeout(150);
  await page.mouse.click(at.x, at.y);
  await page.keyboard.type("90");
  await page.keyboard.press("Enter");
  const job = await waitForJob(file, (j) => Math.abs(matchLines(j)[0].geom.a.yIn - matchLines(j)[0].geom.b.yIn) < 0.01);
  const after = matchLines(job)[0].geom;
  const flat = Math.abs(after.a.yIn - after.b.yIn) < 0.01;
  const turns = await page.evaluate(() => [...document.querySelectorAll(".match-line-text")].map((n) => n.getAttribute("transform")));
  ctx.report("rotate-90-labels-stay-upright", flat && turns.every((t) => /rotate\(0 /.test(t ?? "")) && after.targetSheetId === "B2", { before, after, turns });
  await page.keyboard.press("Escape");
  await ctx.shot(page, "rotated");
  const mid = { xIn: (after.a.xIn + after.b.xIn) / 2, yIn: after.a.yIn };
  const p = await toScreen(page, Math.min(after.a.xIn, after.b.xIn) + 1.2, mid.yIn - 0.3);
  await ctx.shot(page, "label-horizontal", { clip: { x: p.x - 90, y: p.y - 50, width: 200, height: 100 } });
  await undo(page);
  const undone = await waitForJob(file, (j) => Math.abs(matchLines(j)[0].geom.a.xIn - matchLines(j)[0].geom.b.xIn) < 0.01);
  await redo(page);
  const redone = await waitForJob(file, (j) => Math.abs(matchLines(j)[0].geom.a.yIn - matchLines(j)[0].geom.b.yIn) < 0.01);
  ctx.report("undo-redo-rotate", Math.abs(matchLines(undone)[0].geom.a.xIn - 12) < 0.01 && Math.abs(matchLines(redone)[0].geom.a.yIn - matchLines(redone)[0].geom.b.yIn) < 0.01);
  await undo(page);
  await waitForJob(file, (j) => Math.abs(matchLines(j)[0].geom.a.xIn - matchLines(j)[0].geom.b.xIn) < 0.01);
}
