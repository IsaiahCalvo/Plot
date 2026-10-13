// The steps of scripts/bughunt-24-desk.mjs. Each reads the saved PLT from disk to see what the desk did.
const sheetOf = (doc, id) => doc.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
const layerId = (doc, name) => doc.layers.find((l) => l.name === name)?.id;
const hatches = (doc, id) => (sheetOf(doc, id)?.shapes ?? []).filter((s) => s.geom?.region === "hatch");

async function typed(page, words) {
  await page.keyboard.type(words);
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
}
async function search(page, words) {
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(300);
  await page.keyboard.type(words);
  await page.waitForTimeout(500);
  const list = (await page.locator("[data-cl-list]").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  return list;
}
/** A Layer row's buttons show when you point at the row. */
async function rowButton(page, selector) {
  const button = page.locator(selector).first();
  await button.locator("xpath=..").hover();
  await page.waitForTimeout(200);
  await button.click();
}
async function enterPlan(page) {
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(vp.x + vp.width * 0.85, vp.y + vp.height * 0.85);
  await page.waitForTimeout(500);
  return vp;
}

export const steps = {
  /** Don't print on WAPs, undo, redo; Isolate Cameras from the row's menu, reload, Unisolate. */
  async layers(t) {
    const { page, say } = t;
    await t.tab("B1");
    await page.keyboard.press("Alt+2");
    await t.wait(600);
    const waps = layerId(t.read(), "WAPs");
    await rowButton(page, `[data-layer-print="${waps}"]`);
    let doc = await t.disk((d) => d.layers.find((l) => l.id === waps)?.noPrint === true);
    say("dont print:", doc.layers.find((l) => l.id === waps)?.noPrint, "|", await t.toast());
    await t.shot("dont-print");
    await page.mouse.click(700, 760);
    await page.keyboard.press("Control+z");
    doc = await t.disk((d) => !d.layers.find((l) => l.id === waps)?.noPrint);
    say("undo:", doc.layers.find((l) => l.id === waps)?.noPrint ?? "prints", "| button:", await page.locator(`[data-layer-print="${waps}"]`).first().getAttribute("aria-pressed"));
    await page.keyboard.press("Control+Shift+z");
    doc = await t.disk((d) => d.layers.find((l) => l.id === waps)?.noPrint === true);
    say("redo:", doc.layers.find((l) => l.id === waps)?.noPrint, "| button:", await page.locator(`[data-layer-print="${waps}"]`).first().getAttribute("aria-pressed"));
    const cams = layerId(doc, "Cameras");
    await rowButton(page, `[data-layer-more="${cams}"]`);
    await t.wait(300);
    await page.locator('[data-layer-item="isolate"]').first().click();
    doc = await t.disk((d) => (sheetOf(d, "B1").layerIsolation?.layerIds.length ?? 0) > 0);
    say("isolated:", JSON.stringify(sheetOf(doc, "B1").layerIsolation), "| hidden:", JSON.stringify(sheetOf(doc, "B1").hiddenLayerIds ?? sheetOf(doc, "B1").layerStates ?? "?").slice(0, 200));
    say("bar:", await page.locator("[data-layer-iso]").first().innerText().catch(() => "none"));
    await t.shot("isolated");
    await t.open();
    await t.tab("B1");
    await page.keyboard.press("Alt+2");
    await t.wait(600);
    say("after reload bar:", await page.locator("[data-layer-iso]").first().innerText().catch(() => "none"));
    await t.tab("B2");
    await page.keyboard.press("Alt+2");
    await t.wait(400);
    say("on B2 bar:", await page.locator("[data-layer-iso]").first().innerText().catch(() => "none"));
    await t.tab("B1");
    await page.keyboard.press("Alt+2");
    await t.wait(400);
    await page.locator("[data-layer-uniso]").first().click();
    doc = await t.disk((d) => !sheetOf(d, "B1").layerIsolation);
    say("unisolated:", JSON.stringify(sheetOf(doc, "B1").layerIsolation ?? null));
    await t.shot("unisolated");
    await page.mouse.click(700, 760);
    await page.keyboard.press("Control+z");
    doc = await t.disk((d) => Boolean(sheetOf(d, "B1").layerIsolation));
    say("undo unisolate:", JSON.stringify(sheetOf(doc, "B1").layerIsolation ?? null));
    await page.keyboard.press("Control+z");
    doc = await t.disk((d) => !sheetOf(d, "B1").layerIsolation);
    say("undo isolate:", JSON.stringify(sheetOf(doc, "B1").layerIsolation ?? null));
  },

  /** Match Layer: pick WAP-1-01, LAYMCH, click C-1-01; one undo puts it back. */
  async match(t) {
    const { page, say } = t;
    await t.tab("B1");
    if (sheetOf(t.read(), "B1").layerIsolation) say("unisolate first:", await search(page, "unisolate"));
    await enterPlan(page);
    const wap = await t.mark("WAP-1-01");
    const cam = await t.mark("C-1-01");
    await page.mouse.click(wap.x, wap.y);
    await t.wait(400);
    say("search:", await search(page, "match layer"));
    say("prompt:", (await page.locator(".cmd-prompt, [data-cmd-prompt]").first().innerText().catch(() => "")).slice(0, 200));
    await page.mouse.click(cam.x, cam.y);
    let doc = await t.disk((d) => d.devices.find((x) => x.id === wap.id).layerId === d.devices.find((x) => x.id === cam.id).layerId);
    const on = (d) => d.layers.find((l) => l.id === d.devices.find((x) => x.id === wap.id).layerId)?.name;
    say("WAP-1-01 on:", on(doc), "|", await t.toast());
    await t.shot("matched");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    doc = await t.disk((d) => on(d) === "WAPs");
    say("undo:", on(doc));
  },
};
