// The pathways walk's drawing and Schedule checks (`scripts/pathways-walk.mjs`).
import { clickAt, dblAt, deviceId, pathwaysOf, readJob, scheduleRows, sheetOf, viewportMapper, waitForJob } from "./pathways-kit.mjs";

export { checkCloseUp, checkEdit, checkIssue, checkPhone, checkReopen } from "./pathways-checks-more.mjs";

/** The home run: C-1-03 across to C-1-01, up past C-1-02, and to the IDF beside ACP-1-01. */
export const HOME_RUN = [[23.8, 13.97], [23.8, 15.1], [15.93, 15.1], [15.93, 8.72], [16.3, 8.72], [16.3, 6.5], [18.74, 6.5], [18.74, 5.45]];
const CONDUIT = [[19.4, 6.5], [26.5, 6.5]];
const JHOOKS = [[8.8, 9.85], [8.8, 7.2], [15.2, 7.2]];
const TRAY = [[9.5, 3.4], [25.5, 3.4]];

/** Feet of cable the way the spec says, worked out here on its own: to the route, along it, 10 ft slack, up. */
export function expectedFeet(points, device, scale) {
  const seg = (a, b, p) => {
    const dx = b.xIn - a.xIn;
    const dy = b.yIn - a.yIn;
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / l2));
    return { d: Math.hypot(a.xIn + dx * t - p.xIn, a.yIn + dy * t - p.yIn), t, l: Math.sqrt(l2) };
  };
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += Math.hypot(points[i].xIn - points[i - 1].xIn, points[i].yIn - points[i - 1].yIn);
  let best = { d: Infinity, along: 0 };
  let along = 0;
  for (let i = 1; i < points.length; i += 1) {
    const hit = seg(points[i - 1], points[i], device);
    if (hit.d < best.d) best = { d: hit.d, along: along + hit.t * hit.l };
    along += hit.l;
  }
  return Math.ceil((best.d + total - best.along) / scale / 12 + 10 - 1e-9);
}

async function armPathway(page, kind) {
  await page.click('[data-flyout="g-elements"]');
  await page.waitForTimeout(150);
  await page.click('[data-dock-group="g-elements"] .dock-menu [data-desk-tool="pathway"]');
  await page.waitForSelector("[data-pathway-kind]", { timeout: 3000 });
  await page.click(`[data-pathway-kind="${kind}"]`);
  await page.waitForTimeout(150);
}

async function typePill(page, selector, value) {
  const field = page.locator(selector);
  await field.click();
  await field.fill(value);
  await field.press("Enter");
  await page.waitForTimeout(150);
}

export async function checkDraw(ctx, page, file) {
  await page.click('[data-flyout="g-elements"]');
  await page.waitForTimeout(200);
  const menu = await page.textContent('[data-dock-group="g-elements"] .dock-menu').catch(() => "");
  ctx.report("elements-menu-has-pathway", /Pathway/.test(menu ?? "") && /PW/.test(menu ?? ""), { menu: (menu ?? "").replace(/\s+/g, " ").trim() });
  await ctx.shot(page, "elements-menu");
  await page.keyboard.press("Escape");
  await armPathway(page, "homeRun");
  // Blank: the home run takes its Devices' home closet (IDF-1 on the demo, which has no closets).
  const pill = await page.inputValue("[data-pathway-closet]").catch(() => null);
  const hint = await page.getAttribute("[data-pathway-closet]", "placeholder").catch(() => null);
  ctx.report("command-bar-home-run", pill === "" && hint === "Home closet", { pill, hint });
  await ctx.shot(page, "command-bar-home-run");
  const vp = await viewportMapper(page);
  for (const [x, y] of HOME_RUN.slice(0, -1)) await clickAt(page, vp, x, y);
  await ctx.shot(page, "drawing-home-run");
  const [ex, ey] = HOME_RUN.at(-1);
  await dblAt(page, vp, ex, ey);
  let job = await waitForJob(file, (j) => pathwaysOf(j).length === 1);
  const run = pathwaysOf(job)[0];
  const cams = ["C-1-01", "C-1-02", "C-1-03"].map((name) => deviceId(job, name));
  ctx.report("home-run-saved", run?.kind === "homeRun" && run?.toLabel === "IDF-1" && run.points.length === HOME_RUN.length, { kind: run?.kind, points: run?.points.length });
  ctx.report("home-run-serves-three-cameras", cams.every((id) => run?.deviceIds.includes(id)), { served: run?.deviceIds.length });
  const panel = await page.textContent("[data-selection-section]").then((t) => (t ?? "").replace(/\s+/g, " "));
  ctx.report("home-run-picked-in-panel", /Home run/.test(panel) && /Devices \(3\)/.test(panel), { panel: panel.slice(0, 160) });
  await ctx.shot(page, "home-run-picked");

  // Esc while drawing throws the draft away.
  await armPathway(page, "conduit");
  await clickAt(page, vp, 20, 9);
  await clickAt(page, vp, 22, 9);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  job = readJob(file);
  ctx.report("esc-cancels", pathwaysOf(job).length === 1, { count: pathwaysOf(job).length });

  await armPathway(page, "conduit");
  await typePill(page, "[data-pathway-size]", '1"');
  for (const [x, y] of CONDUIT) await clickAt(page, vp, x, y);
  await page.keyboard.press("Enter");
  job = await waitForJob(file, (j) => pathwaysOf(j).length === 2);
  ctx.report("conduit-saved", pathwaysOf(job)[1]?.kind === "conduit" && pathwaysOf(job)[1]?.size === '1"', { size: pathwaysOf(job)[1]?.size });

  await armPathway(page, "jHooks");
  await typePill(page, "[data-pathway-spacing]", "5");
  for (const [x, y] of JHOOKS) await clickAt(page, vp, x, y);
  await page.click("[data-command-done]");
  job = await waitForJob(file, (j) => pathwaysOf(j).length === 3);
  const hooks = pathwaysOf(job)[2];
  ctx.report("jhooks-saved", hooks?.kind === "jHooks" && hooks?.spacingFt === 5 && hooks.deviceIds.includes(deviceId(job, "WAP-1-03")), { spacing: hooks?.spacingFt, served: hooks?.deviceIds.length });

  await armPathway(page, "tray");
  for (const [x, y] of TRAY) await clickAt(page, vp, x, y);
  await page.keyboard.press("Enter");
  job = await waitForJob(file, (j) => pathwaysOf(j).length === 4);
  ctx.report("tray-saved", pathwaysOf(job)[3]?.kind === "tray" && pathwaysOf(job)[3]?.size === '12"', { size: pathwaysOf(job)[3]?.size });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await ctx.shot(page, "four-kinds");
  const drawn = await page.$$eval("[data-pathway-layer] [data-pathway]", (els) => els.length);
  ctx.report("desk-paints-four", drawn === 4, { drawn });
}

export async function checkSchedule(ctx, page, file) {
  const job = readJob(file);
  const scale = sheetOf(job).viewport.underlay.pageScales[0].paperInPerWorldIn;
  const run = pathwaysOf(job)[0];
  const rows = await scheduleRows(page, "camera");
  const byTag = Object.fromEntries(rows.map((row) => [row.Tag, row]));
  for (const name of ["C-1-01", "C-1-02", "C-1-03"]) {
    const device = job.devices.find((d) => d.name === name).placement;
    const want = `${expectedFeet(run.points, device, scale)} ft`;
    const row = byTag[name] ?? {};
    ctx.report(`schedule-${name}`, row["Cable length"] === want && row.Pathway === "Home run to IDF-1", { got: row["Cable length"], want, pathway: row.Pathway });
  }
  ctx.report("schedule-unserved-blank", (byTag["C-1-04"]?.["Cable length"] ?? "x") === "", { got: byTag["C-1-04"]?.["Cable length"] });
  // Full width shows every column, Cable length and Pathway at the right.
  await page.click("[data-schedule-wide]");
  await page.waitForTimeout(400);
  await ctx.shot(page, "camera-schedule");
  await page.click("[data-close-schedule]");
  await page.waitForTimeout(300);
}
