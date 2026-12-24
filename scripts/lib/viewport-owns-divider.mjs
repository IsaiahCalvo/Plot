// Zone divider, for the viewport-owns walk: the Elements group's fourth face,
// drawn wall to wall across an open floor, splitting a Zone, twice, across
// two Zones, stopping short, and undone.
import { armDockTool as arm } from "./oss-walk-kit.mjs";
import { readJob, sheetOf, viewportMapper, waitForJob } from "./viewport-owns-kit.mjs";

const kinds = (job, kind) => sheetOf(job).shapes.filter((s) => s.geom.kind === kind);
const zoneNames = (job) => kinds(job, "zone").map((z) => z.geom.name).sort();

async function clickAt(page, vp, x, y) {
  const p = vp.at(x, y);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(120);
}

async function divide(page, vp, file, a, b) {
  const count = kinds(readJob(file), "divider").length;
  await arm(page, "divider");
  await clickAt(page, vp, a[0], a[1]);
  await clickAt(page, vp, b[0], b[1]);
  return waitForJob(file, (j) => kinds(j, "divider").length > count);
}

/** The dock's Elements group shows four faces, the fourth Location divider, with its word and DV. */
export async function checkElementsFace(ctx, page) {
  const faces = await page.$$eval('[data-dock-group="g-elements"] .dock-grid [data-desk-tool]', (els) => els.map((el) => el.getAttribute("data-desk-tool")));
  const tip = await page.getAttribute('[data-dock-group="g-elements"] .dock-grid [data-desk-tool="divider"]', "data-tip").catch(() => null);
  const key = await page.getAttribute('[data-dock-group="g-elements"] .dock-grid [data-desk-tool="divider"]', "data-tip-key").catch(() => null);
  ctx.report("elements-four-faces", faces.join(",") === "wall,opening,zone,divider" && tip === "Location divider" && /DV/.test(key ?? ""), { faces, tip, key });
  await page.click('[data-flyout="g-elements"]');
  await page.waitForTimeout(200);
  const menu = await page.textContent('[data-dock-group="g-elements"] .dock-menu').catch(() => "");
  ctx.report("elements-menu-has-divider", /Location divider/.test(menu ?? "") && /DV/.test(menu ?? ""), { menu: (menu ?? "").replace(/\s+/g, " ").trim() });
  await ctx.shot(page, "elements-menu");
  await page.keyboard.press("Escape");
}

export async function checkDivider(ctx, page, file) {
  const vp = await viewportMapper(page);
  // A 10 x 6 in open floor, walls all round, one Zone over the lot.
  await arm(page, "wall");
  for (const [x, y] of [[2, 1], [12, 1], [12, 7], [2, 7], [2, 1]]) await clickAt(page, vp, x, y);
  await page.keyboard.press("Escape");
  await arm(page, "zone");
  await clickAt(page, vp, 5, 4);
  await page.keyboard.press("Escape");
  const zoned = await waitForJob(file, (j) => kinds(j, "zone").length === 1);
  ctx.report("divider-setup-zone", kinds(zoned, "zone").length === 1, { zones: zoneNames(zoned) });
  const split = await divide(page, vp, file, [9, 1.05], [9, 6.95]);
  await page.waitForTimeout(300);
  const focus = await page.evaluate(() => ({ edit: document.activeElement?.getAttribute("data-wall-edit"), value: document.activeElement?.value }));
  ctx.report("divider-splits-zone", kinds(split, "zone").length === 2 && focus.edit === "zone-name" && focus.value === "Room 2", { zones: zoneNames(split), focus });
  await ctx.shot(page, "divider-split-name");
  await page.keyboard.type("Lobby");
  await page.keyboard.press("Enter");
  const named = await waitForJob(file, (j) => zoneNames(j).includes("Lobby"));
  ctx.report("divider-new-zone-named", zoneNames(named).join(",") === "Lobby,Room 1", { zones: zoneNames(named) });
  await page.keyboard.press("Escape");
  const twice = await divide(page, vp, file, [5, 1.05], [5, 6.95]);
  await page.keyboard.press("Escape");
  ctx.report("divider-splits-twice", kinds(twice, "zone").length === 3, { zones: zoneNames(twice) });
  const across = await divide(page, vp, file, [2.05, 4], [11.95, 4]);
  await page.keyboard.press("Escape");
  ctx.report("divider-across-zones", kinds(across, "zone").length === 6, { zones: zoneNames(across) });
  await ctx.shot(page, "divider-across");
  // Under the picked Zone's bar: it holds the look buttons now (KAL-1001) and hangs over the upper rooms.
  const short = await divide(page, vp, file, [11.5, 6.95], [11.5, 5.6]);
  await page.keyboard.press("Escape");
  ctx.report("divider-stops-short", kinds(short, "zone").length === 6 && kinds(short, "divider").length === 4, { zones: kinds(short, "zone").length });
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => kinds(j, "divider").length === 3);
  await page.keyboard.press("Control+z");
  const undone = await waitForJob(file, (j) => kinds(j, "zone").length === 3);
  ctx.report("divider-undo-split", kinds(undone, "zone").length === 3 && kinds(undone, "divider").length === 2, { zones: zoneNames(undone) });
  await page.keyboard.press("Control+y");
  const redone = await waitForJob(file, (j) => kinds(j, "zone").length === 6);
  ctx.report("divider-redo-split", kinds(redone, "zone").length === 6);
  await ctx.shot(page, "divider-redo");
}

/** Keyboard only: typed DV then Enter arms it, Esc lets it go. */
export async function checkDividerKeys(ctx, page) {
  await page.keyboard.press("Escape");
  await page.locator("[data-desk='sheet']").focus();
  await page.keyboard.type("dv");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  const armed = await page.getAttribute('[data-desk-tool="divider"]', "aria-pressed").catch(() => null);
  const prompt = await page.evaluate(() => document.querySelector("[data-dock-slot]")?.textContent?.replace(/\s+/g, " ").trim() ?? "");
  await ctx.shot(page, "keys-divider-armed");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  ctx.report("keys-dv-arms-divider", armed === "true" || /on a wall/i.test(prompt), { armed, prompt: prompt.slice(0, 80) });
}
