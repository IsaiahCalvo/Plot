// The Tools 2 walk's radio checks: two point-to-point radios, Aim at in one
// undo step, the beam's turn handle, the off-beam and too-far warnings, and a
// phone-width glance with coverage on.
import { copyFromLibrary, coverageFacts, deviceOf, panelText, pick, putTypical, settle, typeField, waitDevice } from "./tools2-kit.mjs";

const gap = (a, b) => {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
};

export async function checkRadios(ctx, page, file) {
  await copyFromLibrary(page, ["lib-misc-m8"]);
  await putTypical(page, "WAP-1-02", "M8");
  await putTypical(page, "WAP-1-03", "M8");
  let panel = await panelText(page);
  ctx.report("radio-panel-has-beam", /Radio/.test(panel) && /Beam width/.test(panel) && /Aim at/.test(panel) && /Plot's starting figure/.test(panel), { panel: panel.slice(-500) });
  await page.click("[data-range-show]");
  await settle(page, 400);
  let facts = await coverageFacts(page);
  ctx.report("two-beams-drawn", facts.shapes.length === 2 && facts.shapes.every((s) => s.beam) && facts.handle === 1, facts);
  await ctx.shot(page, "two-radios-before-aim");

  // The Aim at list holds the other radio only, never this one.
  const options = await page.locator("[data-range-aim]").evaluate((s) => [...s.options].map((o) => o.textContent));
  ctx.report("aim-list-skips-itself", options.includes("WAP-1-02") && !options.includes("WAP-1-03"), { options });
  await page.locator("[data-range-aim]").selectOption({ label: "WAP-1-02" });
  const a = await waitDevice(file, "WAP-1-03", (d) => d?.range?.linkTo !== undefined);
  const b = deviceOf(file, "WAP-1-02");
  ctx.report("aim-sets-both-headings", a?.range?.linkTo === b.id && b.range?.linkTo === a.id && Math.abs(gap(a.range.headingDeg, b.range.headingDeg) - 180) < 0.05, { a: a?.range, b: b.range });
  panel = await panelText(page);
  ctx.report("panel-says-aimed", /Aimed at WAP-1-02, [\d,]+ ft away/.test(panel), { panel: panel.slice(-300) });
  await ctx.shot(page, "radios-aimed");

  // One undo puts both back.
  await page.focus("[data-desk='sheet']");
  await page.keyboard.press("Control+z");
  await waitDevice(file, "WAP-1-03", (d) => d?.range === undefined);
  ctx.report("one-undo-unaims-both", deviceOf(file, "WAP-1-03").range === undefined && deviceOf(file, "WAP-1-02").range === undefined, {});
  await page.keyboard.press("Control+y");
  await waitDevice(file, "WAP-1-03", (d) => d?.range?.linkTo !== undefined);
  ctx.report("redo-aims-again", deviceOf(file, "WAP-1-02").range?.linkTo !== undefined, {});

  // Turn one by typing: the other falls out of its beam.
  await pick(page, "WAP-1-03");
  const was = deviceOf(file, "WAP-1-03").range.headingDeg;
  await typeField(page, "range-heading", String(Math.round(was + 90)));
  panel = await panelText(page);
  ctx.report("off-beam-warns", /WAP-1-02 is outside WAP-1-03's beam\. Use Aim at to point them at each other\./.test(panel), { panel: panel.slice(-300) });
  await ctx.shot(page, "radio-off-beam");

  // Drag the turn handle back toward the other radio: the warning goes.
  const target = await page.locator('.device-mark[aria-label^="WAP-1-02,"]').boundingBox();
  const handle = await page.locator("[data-range-handle]").boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 10 });
  await page.mouse.up();
  await settle(page, 500);
  panel = await panelText(page);
  ctx.report("handle-turn-clears-warning", !/outside/.test(panel), { heading: deviceOf(file, "WAP-1-03").range?.headingDeg, panel: panel.slice(-200) });

  // Too short a reach, and a zero-width beam refused.
  await typeField(page, "range-reach", "10");
  panel = await panelText(page);
  ctx.report("short-reach-warns", /Radios WAP-1-03 and WAP-1-02 are [\d,]+ ft apart\. WAP-1-03 reaches 10 ft\./.test(panel), { panel: panel.slice(-300) });
  await typeField(page, "range-angle", "0");
  ctx.report("zero-width-refused", deviceOf(file, "WAP-1-03").range?.angleDeg === undefined, {});
  await typeField(page, "range-angle", "30");
  await waitDevice(file, "WAP-1-03", (d) => d?.range?.angleDeg === 30);
  ctx.report("width-30-saved", deviceOf(file, "WAP-1-03").range?.angleDeg === 30, {});
  await ctx.shot(page, "radio-short-reach");
  facts = await coverageFacts(page);
  ctx.report("still-two-beams", facts.shapes.length === 2, facts);
}

/** A 390 phone with coverage on: the desk opens, no side scroll, the beams still draw. */
export async function checkPhone(ctx, page, file) {
  // A typed circle on a WAP (no gateway Typical: typed numbers alone draw it), Coverage on.
  const { readJob } = await import("./pathways-kit.mjs");
  const { openJob } = await import("./oss-walk-kit.mjs");
  const { writeFileSync } = await import("node:fs");
  const raw = readJob(file);
  raw.devices.find((d) => d.name === "WAP-1-01").range = { kind: "circle", reachFt: 40 };
  const sheet = raw.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
  sheet.layerStates = [...(sheet.layerStates ?? []).filter((s) => s.layerId !== "layer-coverage"), { layerId: "layer-coverage", hidden: false, locked: false }];
  await page.goto("about:blank");
  writeFileSync(file, JSON.stringify(raw));
  await openJob(page, ctx.baseUrl);
  await page.waitForTimeout(400);
  const facts = await coverageFacts(page);
  ctx.report("phone-typed-circle-draws", facts.shapes.length === 1, facts);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ctx.report("phone-no-side-scroll", wide, {});
  await ctx.shot(page, "phone");
}
