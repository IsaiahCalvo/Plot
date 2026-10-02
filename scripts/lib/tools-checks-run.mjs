// The tools walk's cable max run checks (`scripts/tools-walk.mjs`): a CAT 6
// home run past 295 ft on the scaled demo office, then the same plan with no scale.
import { writeFileSync } from "node:fs";
import { openJob } from "./oss-walk-kit.mjs";
import { clickAt, dblAt, pathwaysOf, readJob, viewportMapper, waitForJob } from "./pathways-kit.mjs";
import { panelText } from "./tools-checks.mjs";

/** C-1-03 to the closet by ACP-1-01, up and down the plan twice: well past 295 ft. */
const ZIGZAG = [[23.8, 13.97], [23.8, 15.1], [9, 15.1], [9, 3.5], [26, 3.5], [26, 15], [10, 15], [10, 4], [18.74, 4], [18.74, 4.97]];

async function drawHomeRun(page) {
  await page.click('[data-flyout="g-elements"]');
  await page.waitForTimeout(150);
  await page.click('[data-dock-group="g-elements"] .dock-menu [data-desk-tool="pathway"]');
  await page.waitForSelector("[data-pathway-kind]", { timeout: 3000 });
  await page.click('[data-pathway-kind="homeRun"]');
  await page.waitForTimeout(150);
  const vp = await viewportMapper(page);
  for (const [x, y] of ZIGZAG.slice(0, -1)) await clickAt(page, vp, x, y);
  const [ex, ey] = ZIGZAG.at(-1);
  await dblAt(page, vp, ex, ey);
  return vp;
}

export async function checkMaxRun(ctx, page, file) {
  const vp = await drawHomeRun(page);
  const job = await waitForJob(file, (j) => pathwaysOf(j).length === 1);
  ctx.report("long-run-saved", pathwaysOf(job).length === 1, {});
  const overs = await page.locator("[data-pathway-layer] [data-run-over]").count();
  ctx.report("route-past-limit-in-red", overs > 0, { overs });
  const panel = await panelText(page);
  ctx.report("panel-says-ft-over", /\d+ ft over/.test(panel) && /CAT 6 stops at 295 ft/.test(panel), { panel: panel.slice(0, 400) });
  await ctx.shot(page, "long-run-picked");

  // Hover the red part: the tip says how far over.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const box = await page.locator("[data-pathway-layer] .pathway-over-hit").first().boundingBox();
  const hit = await page.evaluate(() => {
    const path = document.querySelector("[data-pathway-layer] .pathway-over-hit");
    const length = path.getTotalLength();
    const mid = path.getPointAtLength(length * 0.6);
    const point = path.ownerSVGElement.createSVGPoint();
    point.x = mid.x;
    point.y = mid.y;
    const screen = point.matrixTransform(path.getScreenCTM());
    return { x: screen.x, y: screen.y };
  });
  await page.mouse.move(hit.x - 5, hit.y - 5);
  await page.mouse.move(hit.x, hit.y, { steps: 4 });
  await page.waitForTimeout(1000);
  const tip = await page.locator(".tooltip:not([hidden])").textContent().catch(() => "");
  ctx.report("hover-says-ft-over", /ft over/.test(tip ?? ""), { tip, box });
  await ctx.shot(page, "hover-ft-over");

  // Issue lists it.
  await page.mouse.move(5, 5);
  await page.click("#print-set");
  await page.waitForSelector("[data-print-set-list]", { timeout: 5000 }).catch(() => {});
  const issue = (await page.textContent("[data-print-set-list]").catch(() => "")) ?? "";
  ctx.report("issue-lists-long-run", /C-1-03 on B01 runs \d+ ft\. CAT 6 stops at 295 ft/.test(issue), { issue: issue.replace(/\s+/g, " ").slice(0, 300) });
  await ctx.shot(page, "issue-check");
  await page.keyboard.press("Escape");

  // The same plan with no scale: no red, no warning, the panel asks for a scale.
  await page.goto("about:blank");
  const raw = readJob(file);
  const sheet = raw.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
  sheet.viewport.underlay.pageScales = [];
  writeFileSync(file, JSON.stringify(raw));
  await openJob(page, ctx.baseUrl);
  const bare = await page.locator("[data-pathway-layer] [data-run-over]").count();
  ctx.report("no-scale-no-warning", bare === 0, { bare });
  await clickAt(page, vp, 9, 9);
  await page.waitForTimeout(300);
  const noScale = await panelText(page);
  ctx.report("no-scale-panel-asks-for-scale", /Set the plan's scale/.test(noScale) && !/ft over/.test(noScale), { panel: noScale.slice(0, 300) });
  await ctx.shot(page, "no-scale");
}
