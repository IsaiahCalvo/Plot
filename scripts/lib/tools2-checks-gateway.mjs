// The Tools 2 walk's gateway checks: a gateway circle, wireless locks in and out
// of reach, the Coverage Layer toggle, typed reach (0, words, blank), a lock
// dragged out of reach, Issue, Viewport zoom, and a plan with no scale.
import { writeFileSync } from "node:fs";
import { openJob } from "./oss-walk-kit.mjs";
import { circleOffset, copyFromLibrary, coverageFacts, deviceOf, issueText, markCenter, panelText, pick, putTypical, readJob, settle, typeField, waitDevice } from "./tools2-kit.mjs";

export async function checkGateway(ctx, page, file) {
  await copyFromLibrary(page, ["lib-misc-m4", "lib-door-c1"]);
  const m4 = await putTypical(page, "WAP-1-01", "M4");
  ctx.report("gateway-takes-m4", Boolean(m4), { m4 });
  let panel = await panelText(page);
  ctx.report("panel-coverage-off-offers-button", /Coverage/.test(panel) && /Gateway/.test(panel) && (await page.locator("[data-range-show]").count()) === 1, { panel: panel.slice(-400) });
  ctx.report("layer-off-draws-nothing", (await coverageFacts(page)).shapes.length === 0);
  await page.click("[data-range-show]");
  await settle(page, 400);
  let facts = await coverageFacts(page);
  ctx.report("show-coverage-draws-circle", facts.shapes.length === 1 && !facts.shapes[0].beam, facts);
  await ctx.shot(page, "gateway-circle");

  // Two locks: CR-1-02 is about 25 ft away, CR-1-01 about 48 ft. The gateway reaches 30 ft.
  await putTypical(page, "CR-1-01", "C1");
  await putTypical(page, "CR-1-02", "C1");
  facts = await coverageFacts(page);
  ctx.report("far-lock-gets-red-ring", facts.misses.length === 1 && /^Lock CR-1-01 is 4\d ft from the nearest gateway, WAP-1-01\. Its reach is 30 ft\.$/.test(facts.misses[0]), facts);
  panel = await panelText(page);
  ctx.report("lock-panel-says-in-reach", /In reach: WAP-1-01 reaches 30 ft/.test(panel), { panel: panel.slice(-300) });
  await pick(page, "CR-1-01");
  panel = await panelText(page);
  ctx.report("far-lock-panel-says-out", /Out of reach\. WAP-1-01 reaches 30 ft/.test(panel), { panel: panel.slice(-300) });
  await ctx.shot(page, "lock-out-of-reach");

  // Typed reach: words refused, 60 covers both, 0 draws nothing, blank goes back to 30.
  await pick(page, "WAP-1-01");
  await typeField(page, "range-reach", "far");
  const refused = (await page.textContent(".status, [data-status]").catch(() => "")) ?? "";
  ctx.report("reach-refuses-words", deviceOf(file, "WAP-1-01").range === undefined, { refused });
  await typeField(page, "range-reach", "60");
  await waitDevice(file, "WAP-1-01", (d) => d?.range?.reachFt === 60);
  facts = await coverageFacts(page);
  ctx.report("reach-60-covers-both", facts.misses.length === 0 && deviceOf(file, "WAP-1-01").range?.reachFt === 60, facts);
  await ctx.shot(page, "gateway-60ft");
  await typeField(page, "range-reach", "0");
  facts = await coverageFacts(page);
  panel = await panelText(page);
  ctx.report("reach-0-draws-nothing", facts.shapes.length === 0 && /nothing draws/.test(panel), { facts, panel: panel.slice(-300) });
  await typeField(page, "range-reach", "");
  await waitDevice(file, "WAP-1-01", (d) => d?.range === undefined);
  ctx.report("blank-reach-follows-maker", deviceOf(file, "WAP-1-01").range === undefined && (await coverageFacts(page)).shapes.length === 1);
  await typeField(page, "range-reach", "60");

  // Drag CR-1-02 to the far corner: now out of reach.
  await pick(page, "CR-1-02");
  const from = await markCenter(page, "CR-1-02");
  const vpBox = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(vpBox.x + vpBox.width * 0.15, vpBox.y + vpBox.height * 0.2, { steps: 12 });
  await page.mouse.up();
  await settle(page, 500);
  facts = await coverageFacts(page);
  ctx.report("dragged-lock-out-of-reach", facts.misses.some((t) => t.startsWith("Lock CR-1-02")), facts);
  await ctx.shot(page, "lock-dragged-out");
  await page.keyboard.press("Escape");
  const issue = await issueText(page);
  ctx.report("issue-lists-lock", /On B\d+: Lock CR-1-02 is [\d,]+ ft from the nearest gateway, WAP-1-01\. Its reach is 60 ft\./.test(issue), { issue: issue.slice(0, 400) });
  await ctx.shot(page, "issue-lock");
  await page.keyboard.press("Escape");
  await settle(page);

  // Two cameras: zoom the plan in Viewport mode; the circle stays on its gateway.
  await pick(page, "WAP-1-01");
  const id = deviceOf(file, "WAP-1-01").id;
  const before = await circleOffset(page, id);
  const vp = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.move(vp.x + vp.width * 0.5, vp.y + vp.height * 0.5);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -400);
  await page.keyboard.up("Control");
  await settle(page, 500);
  const after = await circleOffset(page, id);
  ctx.report("viewport-zoom-keeps-circle-on-gateway", before && after && after.dx < 2 && after.dy < 2 && Math.abs(after.w - before.w) > 1, { before, after });
  await ctx.shot(page, "viewport-zoomed");
}

/** The same job with the plan's scale taken away: no circles, no ring, the panel asks for a scale. */
export async function checkNoScale(ctx, page, file) {
  await page.goto("about:blank");
  const raw = readJob(file);
  const sheet = raw.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
  sheet.viewport.underlay.pageScales = [];
  writeFileSync(file, JSON.stringify(raw));
  await openJob(page, ctx.baseUrl);
  await pick(page, "WAP-1-01");
  const facts = await coverageFacts(page);
  const panel = await panelText(page);
  ctx.report("no-scale-no-coverage", facts.shapes.length === 0 && facts.misses.length === 0, facts);
  ctx.report("no-scale-panel-asks", /Set the plan's scale to see coverage/.test(panel), { panel: panel.slice(-300) });
  await ctx.shot(page, "no-scale");
  await settle(page);
}
