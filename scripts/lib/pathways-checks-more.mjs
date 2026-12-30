// The pathways walk's edit, reopen, issue and phone checks (`scripts/pathways-walk.mjs`).
import { execFileSync } from "node:child_process";
import path from "node:path";
import { openJob } from "./oss-walk-kit.mjs";
import { clickAt, deviceId, pathwaysOf, readJob, scheduleRows, viewportMapper, waitForJob } from "./pathways-kit.mjs";

const panelText = (page) => page.textContent("[data-selection-section]").then((t) => (t ?? "").replace(/\s+/g, " ").trim());

export async function checkEdit(ctx, page, file) {
  const vp = await viewportMapper(page);
  // A press on the route's long run between C-1-01 and C-1-03 picks it.
  await clickAt(page, vp, 20, 15.1);
  let text = await panelText(page);
  ctx.report("pick-shows-pathway", /Pathway/.test(text) && /Blocks \(3\)/.test(text) && /C-1-01/.test(text), { text: text.slice(0, 220) });
  await ctx.shot(page, "pathway-panel");

  // Drag the closet end to a new spot: one undo step puts it back.
  const before = pathwaysOf(readJob(file))[0].points.at(-1);
  const grip = page.locator('[data-pathway-grip][data-index="7"]');
  const box = await grip.boundingBox();
  const to = vp.at(19.6, 5.45);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) await page.mouse.move(box.x + (to.x - box.x) * (i / 6), to.y, { steps: 2 });
  await page.mouse.up();
  let job = await waitForJob(file, (j) => Math.abs(pathwaysOf(j)[0].points.at(-1).xIn - before.xIn) > 0.5);
  const moved = pathwaysOf(job)[0].points.at(-1);
  ctx.report("grip-drag-moves-end", Math.abs(moved.xIn - 19.6) < 0.05, { moved });
  await ctx.shot(page, "grip-dragged");
  await page.keyboard.press("Control+z");
  job = await waitForJob(file, (j) => Math.abs(pathwaysOf(j)[0].points.at(-1).xIn - before.xIn) < 1e-6);
  ctx.report("grip-drag-one-undo", Math.abs(pathwaysOf(job)[0].points.at(-1).xIn - before.xIn) < 1e-6, { end: pathwaysOf(job)[0].points.at(-1) });

  // Remove a Device from the route in the panel; undo brings it back.
  await clickAt(page, vp, 20, 15.1);
  const c3 = deviceId(job, "C-1-03");
  await page.click(`[data-pathway-unlink="${c3}"]`);
  job = await waitForJob(file, (j) => pathwaysOf(j)[0].deviceIds.length === 2);
  ctx.report("panel-remove-device", !pathwaysOf(job)[0].deviceIds.includes(c3), { served: pathwaysOf(job)[0].deviceIds.length });
  await page.keyboard.press("Control+z");
  job = await waitForJob(file, (j) => pathwaysOf(j)[0].deviceIds.length === 3);
  ctx.report("remove-undone", pathwaysOf(job)[0].deviceIds.includes(c3));

  // A Device the route serves shows its run.
  const cam = job.devices.find((d) => d.name === "C-1-01").placement;
  await clickAt(page, vp, cam.xIn, cam.yIn);
  text = await panelText(page);
  ctx.report("device-shows-cable-run", /Cable run/.test(text) && /Home run to IDF-1/.test(text) && /\d+ ft/.test(text), { text: text.slice(-200) });
  await ctx.shot(page, "device-cable-run");

  // Delete the tray with it picked, then undo.
  await page.keyboard.press("Escape");
  await clickAt(page, vp, 22, 3.4 + 0.045);
  text = await panelText(page);
  ctx.report("pick-tray", /Cable tray/.test(text), { text: text.slice(0, 120) });
  await page.keyboard.press("Delete");
  job = await waitForJob(file, (j) => pathwaysOf(j).length === 3);
  ctx.report("delete-removes", pathwaysOf(job).length === 3);
  await page.keyboard.press("Control+z");
  job = await waitForJob(file, (j) => pathwaysOf(j).length === 4);
  ctx.report("delete-undone", pathwaysOf(job).length === 4);
  await page.keyboard.press("Escape");
}

export async function checkReopen(ctx, page, file) {
  await page.reload({ waitUntil: "networkidle" });
  await openJob(page, ctx.baseUrl);
  const drawn = await page.$$eval("[data-pathway-layer] [data-pathway]", (els) => els.length);
  ctx.report("reopen-paints-four", drawn === 4, { drawn });
  const rows = await scheduleRows(page, "camera");
  const c1 = rows.find((row) => row.Tag === "C-1-01");
  ctx.report("reopen-schedule-length", /^\d+ ft$/.test(c1?.["Cable length"] ?? ""), { got: c1?.["Cable length"] });
  await page.click("[data-close-schedule]");
  await page.waitForTimeout(300);
  await ctx.shot(page, "reopened");
  const job = readJob(file);
  ctx.report("reopen-file-kept", pathwaysOf(job).length === 4);
}

export async function checkIssue(ctx, page) {
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-dialog]");
  const download = page.waitForEvent("download", { timeout: 90_000 });
  await page.click("[data-print-confirm]");
  const out = path.join(path.dirname(ctx.scratch), `.${ctx.label}-issued.pdf`);
  await (await download).saveAs(out);
  const text = execFileSync("pdftotext", ["-layout", out, "-"], { encoding: "utf8" });
  const pages = text.split("\f");
  const at = pages.findIndex((p) => p.includes("TO IDF-1"));
  ctx.report("pdf-prints-closet", at >= 0 && pages[at].includes('1"C') && pages[at].includes('12" TRAY'), { page: at + 1 });
  if (at >= 0) {
    const stem = path.join(path.dirname(ctx.scratch), `${ctx.label}-pdf-b01`);
    execFileSync("pdftoppm", ["-f", String(at + 1), "-l", String(at + 1), "-r", "60", "-png", "-singlefile", out, stem]);
    // The routes up close: 6 x 4.5 in of the plan around the IDF, at 200 dpi.
    execFileSync("pdftoppm", ["-f", String(at + 1), "-l", String(at + 1), "-r", "200", "-x", "1500", "-y", "600", "-W", "2400", "-H", "1700", "-png", "-singlefile", out, `${stem}-detail`]);
  }
}

export async function checkPhone(ctx, page, file) {
  await ctx.shot(page, "phone-sheet");
  await page.click('[data-phone-stop="tools"]');
  await page.waitForTimeout(250);
  await ctx.shot(page, "phone-tools");
  const tile = page.locator('.phone-tools [data-desk-tool="pathway"]');
  ctx.report("phone-has-pathway-tile", (await tile.count()) === 1);
  await tile.click();
  await page.waitForTimeout(250);
  await ctx.shot(page, "phone-command-bar");
  const vp = await viewportMapper(page);
  const job0 = readJob(file);
  const cam = job0.devices.find((d) => d.name === "C-1-02").placement;
  for (const [x, y] of [[cam.xIn, cam.yIn], [cam.xIn, 6.5], [18.74, 6.5], [18.74, 5.45]]) {
    const p = vp.at(x, y);
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForTimeout(200);
  }
  await page.click("[data-command-done]");
  const job = await waitForJob(file, (j) => pathwaysOf(j).length === 1);
  ctx.report("phone-draws-home-run", pathwaysOf(job)[0]?.deviceIds.includes(deviceId(job, "C-1-02")), { count: pathwaysOf(job).length });
  await page.waitForTimeout(300);
  await ctx.shot(page, "phone-drawn");
}

/** Zoomed in on the IDF on the desk, to read the arrowhead, TO IDF-1, the conduit size and the hooks. */
export async function checkCloseUp(ctx, page) {
  const vp = await viewportMapper(page);
  const at = vp.at(18.4, 6.2);
  await page.mouse.move(at.x, at.y);
  // Ctrl+wheel zooms about the pointer, as every CAD desk does.
  await page.keyboard.down("Control");
  for (let i = 0; i < 3; i += 1) {
    await page.mouse.wheel(0, -240);
    await page.waitForTimeout(80);
  }
  await page.keyboard.up("Control");
  await page.waitForTimeout(400);
  await ctx.shot(page, "close-up-idf");
  const label = await page.$$eval("[data-pathway-layer] .pathway-label", (els) => els.map((el) => el.textContent));
  ctx.report("desk-labels", label.includes("TO IDF-1") && label.includes('1"C') && label.includes('12" TRAY'), { label });
}
