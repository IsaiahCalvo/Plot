// The drag checks of the viewport-owns walk. The inside of a Viewport is an endless canvas (Nov 10 2026):
// a Device dragged or nudged past the frame goes there, and the frame crops it.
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

/**
 * The inside of a Viewport is an endless canvas and its frame is the only crop (Isaiah, Nov 10 2026). WAP-1-03
 * dragged toward the title block goes where he lets go: past the frame, saved there, cropped by the frame so
 * nothing paints over the title block, and no toast says it was held.
 */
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
  const past = wap.placement.xIn > frameOf(sheetOf(job)).w;
  const tag = await page.evaluate(() => {
    const mark = [...document.querySelectorAll(".device-mark")].find((m) => m.textContent.includes("WAP-1-03"));
    const frame = document.querySelector("[data-viewport]").getBoundingClientRect();
    const box = mark?.getBoundingClientRect();
    // What paints at the mark's middle: with the crop on, it is never the mark itself once past the frame.
    const top = box ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
    return box ? { left: box.left, frame: frame.right, shows: Boolean(top && mark.contains(top)) && box.left < frame.right } : null;
  });
  const cropped = Boolean(tag && (!tag.shows || tag.left < tag.frame));
  ctx.report("title-block-drag-free", past && cropped && !/held inside/i.test(toast), { x: wap.placement.xIn, toast, tag });
  await ctx.shot(page, "title-block-drag");
  await page.keyboard.press("Control+z");
  await saved(page);
  const undone = await waitForJob(file, (j) => Math.abs(deviceNamed(j, "WAP-1-03").placement.xIn - before.xIn) < 1e-6);
  await page.keyboard.press("Control+y");
  await saved(page);
  const redone = await waitForJob(file, (j) => Math.abs(deviceNamed(j, "WAP-1-03").placement.xIn - wap.placement.xIn) < 1e-6);
  ctx.report("title-block-drag-undo-redo", Math.abs(deviceNamed(undone, "WAP-1-03").placement.xIn - before.xIn) < 1e-6 && Math.abs(deviceNamed(redone, "WAP-1-03").placement.xIn - wap.placement.xIn) < 1e-6);
  // Back where it was, so the checks after this one find it on the plan.
  await page.keyboard.press("Control+z");
  await saved(page);
  await waitForJob(file, (j) => Math.abs(deviceNamed(j, "WAP-1-03").placement.xIn - before.xIn) < 1e-6);
}

/** Every edge and corner, past the frame: C-1-04 goes there each time, no unseen edge stops it, and Undo brings it back. */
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
    const to = { x: clampX(x), y: clampY(y) };
    await dragBy(page, from, to, 12);
    await saved(page);
    const job = await waitForJob(file, moved("C-1-04", before));
    const c = deviceNamed(job, "C-1-04");
    if (!moved("C-1-04", before)(job)) misses.push(`${name}: did not move`);
    // Where the pointer truly left the frame, the Device is past it too (a small window can clamp the pointer inside).
    const left = to.x < vp.l - 1 || to.x > vp.r + 1 || to.y < vp.t - 1 || to.y > vp.b + 1;
    if (left && boxInside(deviceBox(c), frameOf(sheetOf(job)))) misses.push(`${name}: held at ${c.placement.xIn.toFixed(3)},${c.placement.yIn.toFixed(3)}`);
    if (name === "top-left" || name === "bottom-right") await ctx.shot(page, `corner-${name}`);
    await page.keyboard.press("Control+z");
    await saved(page);
    const back = await waitForJob(file, (j) => !moved("C-1-04", before)(j));
    if (moved("C-1-04", before)(back)) misses.push(`${name}: undo did not bring it back`);
  }
  ctx.report("edges-and-corners-free", misses.length === 0, { misses });
}

/** Shift+arrow toward the edge: the pick keeps going past the frame; nothing holds it and no toast says so. */
export async function checkShiftNudge(ctx, page, file) {
  const at = await markAt(page, "WAP-1-03");
  const before = deviceNamed(readJob(file), "WAP-1-03").placement;
  await page.mouse.click(at.x, at.y);
  for (let i = 0; i < 40; i += 1) await page.keyboard.press("Shift+ArrowUp");
  await page.waitForTimeout(900);
  const toast = await toastText(page);
  await saved(page);
  const job = readJob(file);
  const wap = deviceNamed(job, "WAP-1-03");
  ctx.report("shift-nudge-free", wap.placement.yIn < 0 && !/held inside/i.test(toast), { at: wap.placement, toast });
  await ctx.shot(page, "shift-nudge-corner");
  // Undo only as far as the nudges went (they may count as one step or forty).
  for (let i = 0; i < 40 && Math.abs(deviceNamed(readJob(file), "WAP-1-03").placement.yIn - before.yIn) > 1e-6; i += 1) {
    await page.keyboard.press("Control+z");
    await saved(page);
    await page.waitForTimeout(120);
  }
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
