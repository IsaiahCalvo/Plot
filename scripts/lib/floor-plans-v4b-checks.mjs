// The second floor-plans round's checks (`scripts/floor-plans-v4b-walk.mjs`):
// a route that follows its Device, edits that carry routes, two Devices on
// one spot, and the quiet note at Issue. Uses the demo office (Round Seven).
import { HOME_RUN } from "./pathways-checks.mjs";
import { clickAt, dblAt, deviceId, pathwaysOf, readJob, viewportMapper, waitForJob } from "./pathways-kit.mjs";

const markOf = (name) => `.device-mark[aria-label^="${name},"]`;
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= tol;
const placeOf = (job, name) => job.devices.find((device) => device.name === name)?.placement;

async function centerOf(page, name) {
  const box = await page.locator(markOf(name)).first().boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2, box } : null;
}

async function armPathway(page) {
  await page.click('[data-flyout="g-elements"]');
  await page.waitForTimeout(150);
  await page.click('[data-dock-group="g-elements"] .dock-menu [data-desk-tool="pathway"]');
  await page.waitForSelector("[data-pathway-kind]", { timeout: 3000 });
  await page.click('[data-pathway-kind="homeRun"]');
  await page.waitForTimeout(150);
}

const routeD = (page) => page.evaluate(() => document.querySelector("[data-pathway-layer] [data-pathway] path")?.getAttribute("d") ?? "");

/** Draw the home run, then drag C-1-03 down an inch: the route bends with it, live and on release. */
export async function checkFollow(ctx, page, file) {
  await armPathway(page);
  const vp = await viewportMapper(page);
  for (const [x, y] of HOME_RUN.slice(0, -1)) await clickAt(page, vp, x, y);
  await dblAt(page, vp, ...HOME_RUN.at(-1));
  await waitForJob(file, (j) => pathwaysOf(j).length === 1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const at = await centerOf(page, "C-1-03");
  const k = vp.k;
  const before = await routeD(page);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(at.x, at.y - (k * i) / 8, { steps: 2 });
  const t0 = Date.now();
  const mid = await routeD(page);
  ctx.report("route-follows-live-mid-drag", mid !== before && mid.length > 0, { ms: Date.now() - t0 });
  await ctx.shot(page, "follow-mid-drag");
  await page.mouse.up();
  const job = await waitForJob(file, (j) => !near(pathwaysOf(j)[0].points[0].yIn, 13.97));
  const first = pathwaysOf(job)[0].points[0];
  const cam = placeOf(job, "C-1-03");
  ctx.report("route-end-follows-on-release", near(first.xIn, cam.xIn, 0.05) && near(first.yIn, cam.yIn, 0.05), { first, cam: { x: cam.xIn, y: cam.yIn } });
  await ctx.shot(page, "follow-released");
  await page.keyboard.press("Control+z");
  const undone = await waitForJob(file, (j) => near(pathwaysOf(j)[0].points[0].yIn, 13.97));
  ctx.report("undo-puts-route-and-device-back", near(pathwaysOf(undone)[0].points[0].yIn, 13.97) && near(placeOf(undone, "C-1-03").yIn, 13.97));
}

/** A window pick of C-1-03 and its route, copied and pasted: a second route serving the copy. */
export async function checkCopyPaste(ctx, page, file) {
  const vp = await viewportMapper(page);
  const a = vp.at(14.5, 4.0);
  const b = vp.at(25.0, 16.0);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const devices = await page.$$eval(".device-mark.is-selected", (els) => els.length);
  await ctx.shot(page, "window-picked");
  await page.keyboard.press("Control+c");
  await page.waitForTimeout(200);
  // Copy says how many it took: the picked Devices plus the route.
  const said = (await page.evaluate(() => document.body.innerText.match(/Copied \d+/)?.[0])) ?? "";
  ctx.report("window-picks-route", said === `Copied ${devices + 1}`, { devices, said });
  const to = vp.at(12, 12);
  await page.mouse.move(to.x, to.y);
  await page.keyboard.press("Control+v");
  const job = await waitForJob(file, (j) => pathwaysOf(j).length === 2);
  const routes = pathwaysOf(job);
  const copy = routes.find((route) => route.id !== routes[0].id) ?? routes[1];
  const original = new Set(routes[0].deviceIds);
  ctx.report("paste-brings-route", routes.length === 2 && copy.deviceIds.length > 0 && copy.deviceIds.every((id) => !original.has(id)), { routes: routes.length, served: copy?.deviceIds.length });
  await ctx.shot(page, "pasted");
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => pathwaysOf(j).length === 1);
  await page.keyboard.press("Escape");
}

/** Pick the route alone and Rotate it 90° from the dock: every point turns. */
export async function checkRotate(ctx, page, file) {
  const vp = await viewportMapper(page);
  await clickAt(page, vp, 20, 15.1);
  const before = pathwaysOf(readJob(file))[0].points;
  await page.click('.dock-grid [data-desk-tool="rotate"]');
  await page.waitForTimeout(150);
  const c = vp.at(19, 10);
  await page.mouse.click(c.x, c.y);
  await page.keyboard.type("90");
  await page.keyboard.press("Enter");
  const job = await waitForJob(file, (j) => !near(pathwaysOf(j)[0].points[0].xIn, before[0].xIn));
  const after = pathwaysOf(job)[0].points;
  ctx.report("rotate-turns-route", after.length === before.length && !near(after[0].xIn, before[0].xIn), { before: before[0], after: after[0] });
  await ctx.shot(page, "rotated");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => near(pathwaysOf(j)[0].points[0].xIn, before[0].xIn));
}

/** Drag C-1-02 onto C-1-01: both symbols show, side by side, and Issue gives a quiet note. */
export async function checkSameSpot(ctx, page, file) {
  const from = await centerOf(page, "C-1-02");
  const to = await centerOf(page, "C-1-01");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  const job = await waitForJob(file, (j) => near(placeOf(j, "C-1-02").yIn, placeOf(j, "C-1-01").yIn, 0.2));
  await page.waitForTimeout(400);
  // Zoomed out the desk draws glyphs bigger than paper; at 100% the paper wins.
  const spot = await centerOf(page, "C-1-01");
  await page.mouse.move(spot.x, spot.y);
  await page.keyboard.down("Control");
  for (let i = 0; i < 3; i += 1) await page.mouse.wheel(0, -200);
  await page.keyboard.up("Control");
  await page.waitForTimeout(500);
  const a = (await centerOf(page, "C-1-01")).box;
  const b = (await centerOf(page, "C-1-02")).box;
  const apart = a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1;
  ctx.report("same-spot-both-symbols-show", apart, { a, b, c2: placeOf(job, "C-1-02") });
  const mx = (a.x + b.x + b.width) / 2;
  const clip = { x: Math.max(0, mx - 160), y: Math.max(0, a.y - 140), width: 320, height: 240 };
  await ctx.shot(page, "same-spot", { clip });
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-set-list]", { timeout: 6000 }).catch(() => {});
  const note = (await page.textContent("[data-print-set-list]").catch(() => "")) ?? "";
  ctx.report("issue-quiet-note", /C-1-01 and C-1-02 sit on one spot on B01/.test(note), { note: note.replace(/\s+/g, " ").slice(0, 200) });
  await ctx.shot(page, "issue-note");
  await page.keyboard.press("Escape");
  return deviceId(job, "C-1-02");
}

/**
 * Move C-1-04 twice with typed distances (2 ft then 1 ft at the plan's
 * 3/16" scale): the second is 1, not 21, and both run straight right. Then a
 * bad value keeps Move open and says so.
 */
export async function checkTypedMove(ctx, page, file) {
  const vp = await viewportMapper(page);
  const first = readJob(file);
  const start = placeOf(first, "C-1-04");
  const sheet = first.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1");
  const perFt = sheet.viewport.underlay.pageScales[0].paperInPerWorldIn * 12;
  const move = async (typed) => {
    const at = await centerOf(page, "C-1-04");
    await page.mouse.click(at.x, at.y);
    await page.keyboard.press("m");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);
    await page.mouse.click(at.x, at.y);
    // A little off true right, as a hand is: the direction squares up.
    await page.mouse.move(at.x + vp.k * 4, at.y + 3, { steps: 4 });
    if (typed === "abc") {
      // Letters are commands on the desk, so a bad value comes in through the pill itself.
      await page.fill('[data-edit-arg="distance"]', typed);
    } else {
      await page.keyboard.type(typed);
    }
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
  };
  await move("2");
  await move("1");
  const job = await waitForJob(file, (j) => near(placeOf(j, "C-1-04").xIn, start.xIn + 3 * perFt, 0.01));
  const end = placeOf(job, "C-1-04");
  ctx.report("typed-move-replaces-last-value", near(end.xIn, start.xIn + 3 * perFt, 0.01) && near(end.yIn, start.yIn, 0.005), { dx: end.xIn - start.xIn, dy: end.yIn - start.yIn, want: 3 * perFt });
  await move("abc");
  const said = (await page.evaluate(() => document.body.innerText.match(/Type a distance above 0[^\n]*/)?.[0])) ?? "";
  ctx.report("bad-distance-says-so", said.length > 0 && near(placeOf(readJob(file), "C-1-04").xIn, end.xIn, 0.01), { said });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
}
