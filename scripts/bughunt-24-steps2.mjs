// More steps of scripts/bughunt-24-desk.mjs: Hatch, Search by tag, the rail's group and library Typicals.
const sheetOf = (doc, id) => doc.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
const hatches = (doc, id) => (sheetOf(doc, id)?.shapes ?? []).filter((s) => s.geom?.region === "hatch");
const codeOf = (doc, device) => {
  const id = device.typical?.kind === "ref" ? device.typical.typicalId : null;
  const typical = doc.typicals.find((x) => x.id === id);
  return typical ? `${typical.code ?? ""}${typical.number ?? ""}` || typical.id.slice(0, 12) : String(device.typical?.kind ?? "default");
};

async function typed(page, words) {
  await page.keyboard.type(words);
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
}

export const steps2 = {
  /** R draws a rectangle on the plan, H then a click inside fills it; undo, redo, reload, the other Sheet and back. */
  async hatch(t) {
    const { page, say } = t;
    await t.tab("B1");
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + vp.width * 0.85, vp.y + vp.height * 0.85);
    await t.wait(500);
    const o = { x: vp.x + vp.width * 0.72, y: vp.y + vp.height * 0.12 };
    const before = hatches(t.read(), "B1").length;
    await typed(page, "rec");
    await page.mouse.click(o.x, o.y);
    await page.mouse.click(o.x + 120, o.y + 70);
    await t.wait(400);
    await page.keyboard.press("Escape");
    await typed(page, "h");
    await page.mouse.move(o.x + 60, o.y + 35);
    await t.wait(400);
    say("ghost:", await page.locator("[data-hatch-ghost]").count());
    await page.mouse.click(o.x + 60, o.y + 35);
    let doc = await t.disk((d) => hatches(d, "B1").length > before);
    say("hatches:", before, "->", hatches(doc, "B1").length, "layer:", hatches(doc, "B1").at(-1)?.layerId, "fill:", JSON.stringify(hatches(doc, "B1").at(-1)?.fill));
    await t.shot("hatched");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    doc = await t.disk((d) => hatches(d, "B1").length === before);
    say("undo:", hatches(doc, "B1").length);
    await page.keyboard.press("Control+Shift+z");
    doc = await t.disk((d) => hatches(d, "B1").length > before);
    say("redo:", hatches(doc, "B1").length);
    await t.open();
    await t.tab("B2");
    await t.tab("B1");
    await t.shot("after-reload");
    say("after reload on disk:", hatches(t.read(), "B1").length, "| drawn:", await page.locator("[data-shape-id] .hatch, .shape-hatch, [data-region='hatch']").count());
  },

  /** Phone width: the Layers panel, a Device found by its tag, H armed; no sideways scroll at each. */
  async phone(t) {
    const { page, say } = t;
    await t.tab("B1");
    await page.keyboard.press("Alt+2");
    await t.wait(700);
    say("layers open, sideways:", await t.wide(), "| iso bar:", await page.locator("[data-layer-iso]").count());
    await t.shot("layers");
    await page.keyboard.press("Alt+0");
    await t.wait(400);
    await page.keyboard.press("Control+k");
    await page.keyboard.type("c102");
    await t.wait(400);
    await page.keyboard.press("Enter");
    await t.wait(1200);
    say("found, sideways:", await t.wide(), "| rail:", (await t.rail()).slice(0, 160));
    await t.shot("found");
    await page.keyboard.press("Escape");
    await typed(page, "h");
    say("hatch armed, sideways:", await t.wide(), "| prompt:", (await page.locator(".cmd-prompt, [data-cmd-prompt], .command-bar").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 160));
    await t.shot("hatch-armed");
    await page.keyboard.press("Escape");
    for (const id of ["B1", "B2", "C1", "I1", "L1"]) {
      await t.tab(id);
      say(id, "sideways:", await t.wide());
    }
  },

  /** With Cameras isolated on B1 (Shapes hidden): H inside the hidden rectangle, then Ctrl K a hidden WAP's tag. */
  async isohatch(t) {
    const { page, say } = t;
    await t.tab("B1");
    await page.keyboard.press("Alt+2");
    await t.wait(500);
    const row = page.locator('[data-layer-id="layer-cameras"]').first();
    await row.hover();
    await page.locator('[data-layer-more="layer-cameras"]').first().click();
    await t.wait(300);
    await page.locator('[data-layer-item="isolate"]').first().click();
    await t.disk((d) => Boolean(sheetOf(d, "B1").layerIsolation));
    const before = hatches(t.read(), "B1").length;
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + vp.width * 0.85, vp.y + vp.height * 0.85);
    await t.wait(500);
    const o = { x: vp.x + vp.width * 0.72, y: vp.y + vp.height * 0.12 };
    await typed(page, "h");
    await page.mouse.move(o.x + 20, o.y + 20);
    await t.wait(400);
    say("ghost over the hidden rectangle:", await page.locator("[data-hatch-ghost]").count());
    await page.mouse.click(o.x + 20, o.y + 20);
    await t.wait(1500);
    const doc = t.read();
    say("hatches:", before, "->", hatches(doc, "B1").length, "| status:", (await page.locator(".cmd-prompt, [data-cmd-prompt], .command-bar").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 160), "|", await t.toast());
    await t.shot("iso-hatch");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+k");
    await page.keyboard.type("wap101");
    await t.wait(400);
    await page.keyboard.press("Enter");
    await t.wait(1200);
    say("hidden WAP found:", (await t.rail()).slice(0, 200), "|", await t.toast());
    await t.shot("iso-find");
  },

  /** Issue's list with Cameras still isolated on B01 and WAPs set not to print; Show me on the isolation. */
  async issue(t) {
    const { page, say } = t;
    await t.tab("B2");
    await page.locator("#print-set").click();
    await t.wait(3000);
    const text = (await page.locator(".print-warn").allInnerTexts()).join("\n");
    for (const line of text.split("\n").filter(Boolean)) say("warn:", line.slice(0, 260));
    await t.shot("issue-list");
    const row = page.locator("li").filter({ hasText: /isolated/i }).first();
    if (await row.count()) {
      await row.locator("button").first().click();
      await t.wait(1200);
      say("after Show me: on", await page.locator("[data-sheet-tab][aria-selected='true'], [data-sheet-tab].is-active").first().getAttribute("data-sheet-tab").catch(() => "?"), "| bar:", await page.locator("[data-layer-iso]").first().innerText().catch(() => "none"));
      await t.shot("issue-show-me");
    } else say("no isolated row");
  },

  /** Fast hands: Don't print pressed three times quickly; a hatch then Ctrl Z, Ctrl Shift Z, Ctrl Z at once. Disk, desk and button agree? */
  async rapid(t) {
    const { page, say } = t;
    await t.tab("B2");
    await page.keyboard.press("Alt+2");
    await t.wait(600);
    const button = page.locator('[data-layer-print="layer-cameras"]').first();
    await button.locator("xpath=..").hover();
    const was = t.read().layers.find((l) => l.id === "layer-cameras")?.noPrint === true;
    for (let i = 0; i < 3; i += 1) await button.click({ delay: 10 });
    await t.wait(2500);
    const now = t.read().layers.find((l) => l.id === "layer-cameras")?.noPrint === true;
    say("dont print x3: was", was, "disk now", now, "| button pressed:", await button.getAttribute("aria-pressed"), "| want", !was);
    if (now) {
      await button.click();
      await t.wait(1500);
    }
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + vp.width * 0.85, vp.y + vp.height * 0.85);
    await t.wait(500);
    const o = { x: vp.x + vp.width * 0.72, y: vp.y + vp.height * 0.12 };
    const before = hatches(t.read(), "B2").length;
    await typed(page, "rec");
    await page.mouse.click(o.x, o.y);
    await page.mouse.click(o.x + 120, o.y + 70);
    await page.keyboard.press("Escape");
    await typed(page, "h");
    await page.mouse.click(o.x + 60, o.y + 35);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+Shift+z");
    await page.keyboard.press("Control+z");
    await t.wait(3000);
    const shapes = (sheetOf(t.read(), "B2")?.shapes ?? []).map((s) => s.geom?.region ?? s.geom?.kind);
    say("hatches", before, "->", hatches(t.read(), "B2").length, "(want", before, ") | shapes on disk:", shapes.join(","), "| drawn:", await page.locator("[data-hatch-region], [data-region='hatch'], .shape-hatch").count());
    await t.shot("rapid");
    await t.open();
    await t.tab("B2");
    say("after reload shapes:", (sheetOf(t.read(), "B2")?.shapes ?? []).map((s) => s.geom?.region ?? s.geom?.kind).join(","));
  },

  /** Ctrl K finds a Device by its tag, with and without dashes, from another Sheet. */
  async search(t) {
    const { page, say } = t;
    await t.tab("B1");
    for (const words of ["c201", "C-2-02", "wap 2 01", "IDF 2", "ic101"]) {
      await page.keyboard.press("Control+k");
      await t.wait(300);
      await page.keyboard.type(words);
      await t.wait(500);
      const list = (await page.locator("[data-cl-list]").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 160);
      await page.keyboard.press("Enter");
      await t.wait(1200);
      const on = await page.locator("[data-sheet-tab][aria-selected='true'], [data-sheet-tab].is-active").first().getAttribute("data-sheet-tab").catch(() => "?");
      say(`"${words}" -> [${list}] on ${on} | rail: ${(await t.rail()).slice(0, 120)}`);
      await t.shot(words.replace(/\W+/g, "-"));
      await page.keyboard.press("Escape");
    }
  },

  /** Pick two domes on B2 (Shift), set a library Typical on both, one undo puts both back. Then the intercom's list. */
  async rail(t) {
    const { page, say } = t;
    t.typicalsBefore = t.read().typicals.length;
    await t.tab("B2");
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + vp.width * 0.85, vp.y + vp.height * 0.85);
    await t.wait(500);
    const a = await t.mark("C-2-01");
    const b = await t.mark("C-2-02");
    await page.mouse.click(a.x, a.y);
    await page.keyboard.down("Shift");
    await page.mouse.click(b.x, b.y);
    await page.keyboard.up("Shift");
    await t.wait(700);
    say("rail:", (await t.rail()).slice(0, 300));
    const select = page.locator('select[data-link-select="typical"]').first();
    const options = await select.locator("option").evaluateAll((els) => els.map((e) => `${e.parentElement.tagName === "OPTGROUP" ? "lib " : ""}${e.textContent.trim().slice(0, 40)}`));
    say("options:", options.join(" | "));
    await t.shot("group-picked");
    const n14 = await select.locator("option", { hasText: "N14" }).first().getAttribute("value");
    await select.selectOption(n14);
    let doc = await t.disk((d) => d.typicals.length > t.typicalsBefore);
    const pair = (d) => ["C-2-01", "C-2-02"].map((name) => codeOf(d, d.devices.find((x) => x.name === name))).join(", ");
    say("after N14:", pair(doc), "| typicals:", doc.typicals.length, "|", await t.toast());
    await t.shot("group-n14");
    await page.keyboard.press("Escape");
    await page.mouse.click(700, 760);
    await page.keyboard.press("Control+z");
    doc = await t.disk((d) => d.typicals.length === t.typicalsBefore);
    say("one undo:", pair(doc), "| typicals:", doc.typicals.length);
    await t.tab("B1");
    await page.mouse.dblclick(vp.x + vp.width * 0.85, vp.y + vp.height * 0.85);
    await t.wait(500);
    const ic = await t.mark("IC-1-01");
    await page.mouse.click(ic.x, ic.y);
    await t.wait(700);
    const icOptions = await page.locator('select[data-link-select="typical"]').first().locator("option").evaluateAll((els) => els.map((e) => `${e.parentElement.tagName === "OPTGROUP" ? "lib " : ""}${e.textContent.trim().slice(0, 12)}`));
    say("intercom options:", icOptions.join(" | "));
    await t.shot("intercom");
  },
};
