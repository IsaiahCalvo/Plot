// The frame-hold checks of the viewport-owns walk: a Device dragged, nudged,
// pasted or reloaded mid-drag never ends up cut by the Viewport's frame.
import { boxInside, deviceBox, deviceNamed, devicesOutside, dragBy, enterViewport, frameOf, markAt, readJob, sheetOf, toastText, viewportMapper, waitForJob } from "./viewport-owns-kit.mjs";
import { reloadApp } from "./app-boot.mjs";

/**
 * The drag's save is on disk: the desk says Saved. Reading the file on a 4 s clock alone read the old spot
 * on a loaded machine and reported "did not move".
 */
const saved = (page) =>
  page.waitForFunction(() => [...document.querySelectorAll("[data-save-state]")].every((n) => n.getAttribute("data-save-state") === "saved"), null, { timeout: 30_000 }).catch(() => undefined);

const moved = (name, before) => (job) => {
  const p = deviceNamed(job, name)?.placement;
  return Boolean(p && before && (Math.abs(p.xIn - before.xIn) > 1e-6 || Math.abs(p.yIn - before.yIn) > 1e-6));
};

/** The owner's case: WAP-1-03 dragged onto the title block stops whole inside, tag and all. */
export async function checkTitleBlockDrag(ctx, page, file) {
  const before = deviceNamed(readJob(file), "WAP-1-03").placement;
  // A press in Sheet mode picks the frame (2026-10-02); the drag happens inside the Viewport.
  await enterViewport(page, "WAP-1-03");
  const from = await markAt(page, "WAP-1-03");
  const vp = await viewportMapper(page);
  const width = page.viewportSize().width;
  await dragBy(page, from, { x: Math.min(vp.r + 70, width - 4), y: from.y + 4 });
  await page.waitForTimeout(250);
  const toast = await toastText(page);
  await saved(page);
  const job = await waitForJob(file, moved("WAP-1-03", before));
  const wap = deviceNamed(job, "WAP-1-03");
  const inside = boxInside(deviceBox(wap), frameOf(sheetOf(job)));
  const atEdge = frameOf(sheetOf(job)).w + 0.006 - wap.placement.xIn < 0.2;
  const tag = await page.evaluate(() => {
    const mark = [...document.querySelectorAll(".device-mark")].find((m) => m.textContent.includes("WAP-1-03"));
    const label = mark?.querySelector(".device-label")?.getBoundingClientRect();
    const frame = document.querySelector("[data-viewport]").getBoundingClientRect();
    return label ? { right: label.right, frame: frame.right, visible: label.width > 0 } : null;
  });
  const tagInside = Boolean(tag && (!tag.visible || tag.right <= tag.frame + 0.5));
  ctx.report("title-block-drag-held", inside && atEdge && tagInside && /held inside/i.test(toast), { x: wap.placement.xIn, toast, tag });
  await ctx.shot(page, "title-block-drag");
  await page.keyboard.press("Control+z");
  await saved(page);
  const undone = await waitForJob(file, (j) => Math.abs(deviceNamed(j, "WAP-1-03").placement.xIn - before.xIn) < 1e-6);
  await page.keyboard.press("Control+y");
  await saved(page);
  const redone = await waitForJob(file, (j) => Math.abs(deviceNamed(j, "WAP-1-03").placement.xIn - wap.placement.xIn) < 1e-6);
  ctx.report("title-block-drag-undo-redo", Math.abs(deviceNamed(undone, "WAP-1-03").placement.xIn - before.xIn) < 1e-6 && Math.abs(deviceNamed(redone, "WAP-1-03").placement.xIn - wap.placement.xIn) < 1e-6);
}

/** Every edge and corner, far past the frame: C-1-04 stays whole inside each time. */
export async function checkEdgesAndCorners(ctx, page, file) {
  const size = page.viewportSize();
  const vp = await viewportMapper(page);
  const clampX = (x) => Math.max(3, Math.min(size.width - 3, x));
  const clampY = (y) => Math.max(3, Math.min(size.height - 3, y));
  const midX = (vp.l + vp.r) / 2;
  const midY = (vp.t + vp.b) / 2;
  const targets = {
    left: [vp.l - 60, midY], right: [vp.r + 60, midY], top: [midX, vp.t - 60], bottom: [midX, vp.b + 60],
    "top-left": [vp.l - 60, vp.t - 60], "top-right": [vp.r + 60, vp.t - 60], "bottom-left": [vp.l - 60, vp.b + 60], "bottom-right": [vp.r + 60, vp.b + 60],
  };
  const misses = [];
  for (const [name, [x, y]] of Object.entries(targets)) {
    const before = deviceNamed(readJob(file), "C-1-04").placement;
    await enterViewport(page, "C-1-04");
    const from = await markAt(page, "C-1-04");
    if (!from) {
      misses.push(`${name}: mark not found`);
      continue;
    }
    await dragBy(page, from, { x: clampX(x), y: clampY(y) }, 12);
    await saved(page);
    const job = await waitForJob(file, moved("C-1-04", before));
    const c = deviceNamed(job, "C-1-04");
    // A drag that never moved it would pass the frame check by standing still.
    if (!moved("C-1-04", before)(job)) misses.push(`${name}: did not move`);
    if (!boxInside(deviceBox(c), frameOf(sheetOf(job)))) misses.push(`${name}: ${c.placement.xIn.toFixed(3)},${c.placement.yIn.toFixed(3)}`);
    if (name === "top-left" || name === "bottom-right") await ctx.shot(page, `corner-${name}`);
  }
  ctx.report("edges-and-corners-held", misses.length === 0, { misses });
}

/** Shift+arrow at the edge: the pick stops there, says so, and never slips under the frame. */
export async function checkShiftNudge(ctx, page, file) {
  const at = await markAt(page, "WAP-1-03");
  await page.mouse.click(at.x, at.y);
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("Shift+ArrowRight");
  await page.waitForTimeout(150);
  const toast = await toastText(page);
  for (let i = 0; i < 40; i += 1) await page.keyboard.press("Shift+ArrowUp");
  await page.waitForTimeout(900);
  const job = readJob(file);
  const wap = deviceNamed(job, "WAP-1-03");
  ctx.report("shift-nudge-held", boxInside(deviceBox(wap), frameOf(sheetOf(job))) && wap.placement.yIn < 0.5 && /held inside/i.test(toast), { at: wap.placement, toast });
  await ctx.shot(page, "shift-nudge-corner");
  await page.keyboard.press("Escape");
}

/** Copy every Device and paste it four times over: all of them land inside; undo and redo right after. */
export async function checkPasteMany(ctx, page, file) {
  const start = readJob(file).devices.length;
  const vp = await viewportMapper(page);
  const corner = vp.at(30, 20);
  await page.mouse.move(corner.x, corner.y);
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+c");
  for (let i = 0; i < 4; i += 1) await page.keyboard.press("Control+v");
  const job = await waitForJob(file, (j) => j.devices.length >= start * 5, 6000);
  const onB1 = job.devices.filter((d) => d.placement.sheetId === "B1").length;
  ctx.report("paste-many-inside", job.devices.length > start && devicesOutside(job).length === 0, { devices: job.devices.length, onB1, outside: devicesOutside(job) });
  await ctx.shot(page, "paste-many");
  await page.keyboard.press("Control+z");
  await saved(page);
  const undone = await waitForJob(file, (j) => j.devices.length < job.devices.length);
  await page.keyboard.press("Control+y");
  await saved(page);
  const redone = await waitForJob(file, (j) => j.devices.length === job.devices.length);
  ctx.report("paste-undo-redo", undone.devices.length < job.devices.length && redone.devices.length === job.devices.length && devicesOutside(redone).length === 0);
  await page.keyboard.press("Escape");
}

/** Reload in the middle of a drag: nothing was written, and the job opens clean. */
export async function checkReloadMidDrag(ctx, page, file, reopen) {
  const before = deviceNamed(readJob(file), "C-1-01").placement;
  const from = await markAt(page, "C-1-01");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) await page.mouse.move(from.x + i * 30, from.y + i * 10);
  await reloadApp(page);
  await page.mouse.up().catch(() => {});
  await reopen(page);
  const after = deviceNamed(readJob(file), "C-1-01").placement;
  const same = Math.abs(after.xIn - before.xIn) < 1e-6 && Math.abs(after.yIn - before.yIn) < 1e-6;
  ctx.report("reload-mid-drag", same && Boolean(await page.$("[data-desk='sheet']")), { before, after });
}
