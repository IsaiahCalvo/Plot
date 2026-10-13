// The steps of scripts/bughunt-25-desk.mjs. Each reads the saved PLT from disk to see what the desk did.
const sheetOf = (doc, id) => doc.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
const shapes = (doc, id) => sheetOf(doc, id)?.shapes ?? [];
const kinds = (doc, id) => shapes(doc, id).map((s) => s.geom?.region ?? s.geom?.kind).join(",");

export async function typed(page, words) {
  await page.keyboard.type(words);
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
}
export async function enterPlan(page) {
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(vp.x + vp.width * 0.5, vp.y + vp.height * 0.08);
  await page.waitForTimeout(500);
  return vp;
}

export const steps = {
  /** Hide WAPs on B01, open Issue: the new row names the WAPs, Show me picks one. Then put WAPs back. */
  async issue(t) {
    const { page, say } = t;
    await t.tab("B1");
    await page.keyboard.press("Alt+2");
    await t.wait(600);
    const waps = t.read().layers.find((l) => l.name === "WAPs").id;
    const eye = page.locator(`[data-layer-hide="${waps}"]`).first();
    await eye.locator("xpath=..").hover();
    await eye.click();
    await t.disk((d) => sheetOf(d, "B1").layerStates?.some((s) => s.layerId === waps && s.hidden));
    await page.locator("#print-set").click();
    await t.wait(3000);
    const text = (await page.locator(".print-warn").allInnerTexts()).join("\n");
    for (const line of text.split("\n").filter(Boolean)) say("warn:", line.slice(0, 300));
    await t.shot("issue-list");
    const row = page.locator("li").filter({ hasText: /print on no plan/ }).first();
    if (await row.count()) {
      await row.locator("button").first().click();
      await t.wait(1500);
      say("after Show me | rail:", (await t.rail()).slice(0, 120), "| status:", await t.toast());
      await t.shot("show-me");
    } else say("NO offPlan row");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Alt+2");
    await t.wait(500);
    const eye2 = page.locator(`[data-layer-hide="${waps}"]`).first();
    await eye2.locator("xpath=..").hover();
    await eye2.click();
    const doc = await t.disk((d) => !sheetOf(d, "B1").layerStates?.some((s) => s.layerId === waps && s.hidden));
    say("WAPs shown again:", !sheetOf(doc, "B1").layerStates?.some((s) => s.layerId === waps && s.hidden));
  },

  /** Ctrl K by tag, spaced and bare. */
  async search(t) {
    const { page, say } = t;
    await t.tab("C1");
    for (const words of (process.env.WORDS ?? "wap 1 01|c 1 05|ic102|IDF 1|cr 1 02").split("|")) {
      await page.keyboard.press("Control+k");
      await t.wait(300);
      await page.keyboard.type(words);
      await t.wait(600);
      const list = (await page.locator("[data-cl-list]").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 140);
      await page.keyboard.press("Enter");
      await t.wait(1200);
      say(`"${words}" -> [${list}] | rail: ${(await t.rail()).slice(0, 90)}`);
      await page.keyboard.press("Escape");
    }
  },

  /** The rail on the gate intercom, the pole camera and a camera to remove. */
  async rail(t) {
    const { page, say } = t;
    await t.tab("B1");
    await enterPlan(page);
    for (const tag of ["IC-1-02", "C-1-05", "C-1-06"]) {
      const m = await t.mark(tag);
      await page.mouse.click(m.x, m.y);
      await t.wait(800);
      say(tag, "rail:", (await t.rail()).slice(0, 420));
      const options = await page.locator('select[data-link-select="typical"]').first().locator("option").evaluateAll((els) => els.map((e) => `${e.parentElement.tagName === "OPTGROUP" ? "lib " : ""}${e.textContent.trim().slice(0, 14)}`)).catch(() => []);
      say(tag, "typical options:", options.join(" | ").slice(0, 400));
      await t.shot(tag);
      await page.keyboard.press("Escape");
    }
  },
};

const cmd = async (page, letters) => {
  await page.mouse.move(5, 450);
  await page.keyboard.type(letters, { delay: 40 });
  await page.waitForTimeout(150);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(350);
};
const len = (g) => (g?.a && g?.b ? Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn) : null);

/** Today's drawing tools in the empty paper over the plan: a Line on the polar guide with typed lengths, a Rectangle, Fillet's whole-Polyline option, TTR, Hatch; F10; undo, redo, reload. */
steps.draw = async (t) => {
  const { page, say } = t;
  await t.tab("B1");
  const vp = await enterPlan(page);
  const o = { x: vp.x + vp.width * 0.18, y: vp.y + vp.height * 0.16 };
  const start = shapes(t.read(), "B1").length;
  say("polar button:", await page.locator('[aria-label*="olar"]').first().getAttribute("aria-pressed").catch(() => "?"), "| tracking:", await page.locator('[aria-label*="tracking"]').first().getAttribute("aria-pressed").catch(() => "?"));
  await cmd(page, "L");
  await page.mouse.click(o.x, o.y);
  await page.mouse.move(o.x + 80, o.y + 1, { steps: 6 });
  await t.wait(300);
  say("prompt on the guide:", await t.prompt());
  await t.shot("guide");
  await page.keyboard.type("40");
  await page.keyboard.press("Enter");
  await t.wait(300);
  await page.mouse.move(o.x + 44, o.y - 60, { steps: 6 });
  await t.wait(300);
  await page.keyboard.type("20");
  await page.keyboard.press("Enter");
  await t.wait(300);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  let doc = await t.disk((d) => shapes(d, "B1").length >= start + 2);
  const lines = shapes(doc, "B1").slice(start).map((s) => `${s.geom.kind} ${len(s.geom)?.toFixed(3)} in`);
  say("lines:", lines.join(" | "), "| scale:", sheetOf(doc, "B1").titleBlock?.drawingScale ?? "");
  const r0 = { x: vp.x + vp.width * 0.42, y: vp.y + vp.height * 0.1 };
  await cmd(page, "rec");
  await page.mouse.click(r0.x, r0.y);
  await page.mouse.click(r0.x + 90, r0.y + 60);
  await t.wait(300);
  await page.keyboard.press("Escape");
  await cmd(page, "F");
  await page.keyboard.press("p");
  await t.wait(250);
  await page.keyboard.type("5");
  await t.wait(200);
  say("fillet prompt:", await t.prompt());
  await page.mouse.click(r0.x + 45, r0.y);
  await t.wait(600);
  await page.keyboard.press("Escape");
  doc = await t.disk((d) => shapes(d, "B1").length >= start + 3);
  say("after fillet:", kinds(doc, "B1").split(",").slice(start).join(","), "| rect pts:", shapes(doc, "B1").at(-1)?.geom?.points?.length ?? "-");
  await cmd(page, "TTR");
  await page.keyboard.type("6");
  await t.wait(200);
  say("ttr prompt:", await t.prompt());
  await page.mouse.click(o.x + 20, o.y);
  await t.wait(250);
  await page.mouse.click(r0.x, r0.y + 30);
  await t.wait(600);
  await page.keyboard.press("Escape");
  await cmd(page, "h");
  await page.mouse.move(r0.x + 45, r0.y + 30);
  await t.wait(400);
  say("hatch ghost:", await page.locator("[data-hatch-ghost]").count());
  await page.mouse.click(r0.x + 45, r0.y + 30);
  await t.wait(800);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  doc = await t.disk((d) => shapes(d, "B1").some((s) => s.geom?.region === "hatch"), 4000);
  const made = kinds(doc, "B1").split(",").slice(start);
  say("made:", made.join(","), "| status:", await t.toast());
  await t.shot("drawn");
  await page.keyboard.press("F10");
  await t.wait(300);
  say("F10 -> polar:", await page.locator('[aria-label*="olar"]').first().getAttribute("aria-pressed").catch(() => "?"));
  await page.keyboard.press("F10");
  for (let i = 0; i < made.length; i += 1) await page.keyboard.press("Control+z");
  doc = await t.disk((d) => shapes(d, "B1").length === start, 5000);
  say("undo all:", shapes(doc, "B1").length - start);
  for (let i = 0; i < made.length; i += 1) await page.keyboard.press("Control+Shift+z");
  doc = await t.disk((d) => shapes(d, "B1").length === start + made.length, 5000);
  say("redo all:", kinds(doc, "B1").split(",").slice(start).join(","));
  await t.open();
  await t.tab("B1");
  say("after reload:", kinds(t.read(), "B1").split(",").slice(start).join(","), "| drawn shapes:", await page.locator("[data-shape-id]").count());
  await t.shot("reloaded");
};

/** The Line tool with clicks only: three clicks. */
steps.line3 = async (t) => {
  const { page, say } = t;
  await t.tab("B1");
  const vp = await enterPlan(page);
  const o = { x: vp.x + vp.width * 0.18, y: vp.y + vp.height * 0.3 };
  const start = shapes(t.read(), "B1").length;
  await cmd(page, "L");
  for (const [dx, dy] of [[0, 0], [90, 0], [90, 60]]) {
    await page.mouse.click(o.x + dx, o.y - dy);
    await t.wait(300);
    say("prompt:", await t.prompt());
  }
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  const doc = await t.disk((d) => shapes(d, "B1").length > start);
  say("made:", shapes(doc, "B1").slice(start).map((s) => `${s.geom.kind} ${len(s.geom)?.toFixed(3)}`).join(" | "));
  for (let i = shapes(doc, "B1").length; i > start; i -= 1) await page.keyboard.press("Control+z");
  await t.disk((d) => shapes(d, "B1").length === start);
};

/** The Line tool after a typed length: does it go on from the new end, as AutoCAD's LINE does? */
steps.line2 = async (t) => {
  const { page, say } = t;
  await t.tab("B1");
  const vp = await enterPlan(page);
  const o = { x: vp.x + vp.width * 0.18, y: vp.y + vp.height * 0.3 };
  const start = shapes(t.read(), "B1").length;
  await cmd(page, "L");
  await page.mouse.click(o.x, o.y);
  await page.mouse.move(o.x + 80, o.y + 1, { steps: 6 });
  await t.wait(300);
  await page.keyboard.type("40");
  await page.keyboard.press("Enter");
  await t.wait(400);
  say("prompt after 40:", await t.prompt());
  await page.mouse.move(o.x + 96, o.y - 70, { steps: 6 });
  await t.wait(300);
  say("prompt moving up:", await t.prompt());
  await t.shot("after-40");
  await page.keyboard.type("20");
  await page.keyboard.press("Enter");
  await t.wait(400);
  await page.mouse.click(o.x + 150, o.y - 70);
  await t.wait(400);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  const doc = await t.disk((d) => shapes(d, "B1").length > start);
  say("made:", shapes(doc, "B1").slice(start).map((s) => `${s.geom.kind} ${len(s.geom)?.toFixed(3)}`).join(" | "));
  for (let i = shapes(doc, "B1").length; i > start; i -= 1) await page.keyboard.press("Control+z");
  await t.disk((d) => shapes(d, "B1").length === start);
};

/** A second Sheet from the + button, a Device moved to it with undo; then the Project renamed from Search, and the job reopened by its new name. */
steps.sheets = async (t) => {
  const { page, say } = t;
  const before = t.read().sections.flatMap((s) => s.sheets).length;
  await page.keyboard.press("Control+k");
  await t.wait(300);
  await page.keyboard.type("add a sheet");
  await t.wait(500);
  await page.keyboard.press("Enter");
  await t.wait(900);
  say("add-sheet card:", (await page.locator("[data-add-sheet-card]").first().innerText().catch(() => "none")).replace(/\s+/g, " ").slice(0, 200));
  await t.shot("add-sheet");
  const submit = page.locator("[data-add-sheet-card] button[type='submit']:visible");
  if (await submit.count()) await submit.first().click();
  let doc = await t.disk((d) => d.sections.flatMap((s) => s.sheets).length > before);
  const added = doc.sections.flatMap((s) => s.sheets.map((sh) => `${s.letter}:${sh.id}:${sh.name}`)).filter((x) => x.startsWith("B"));
  say("sheets now:", added.join(" | "));
  await page.keyboard.press("Control+k");
  await t.wait(300);
  await page.keyboard.type("project name");
  await t.wait(500);
  await page.keyboard.press("Enter");
  await t.wait(900);
  const field = page.locator('[data-pp-edit="project-name"]').first();
  say("name field:", await field.count(), await field.inputValue().catch(() => "?"));
  await field.fill("Elm Street North Wing");
  await field.press("Enter");
  await t.wait(2500);
  say("status:", await t.toast());
  const { readdirSync } = await import("node:fs");
  const path = await import("node:path");
  const folder = path.join(t.root, "North Wing");
  say("job folder now:", readdirSync(folder).filter((f) => f.endsWith(".plt")).join(", "), "| url:", page.url().slice(-60));
  await t.shot("renamed");
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 60000 }).catch(() => {});
  await t.wait(1500);
  say("after reload: project", await page.locator(".region-right-rail").first().innerText().then((x) => x.slice(0, 60).replace(/\s+/g, " ")).catch(() => "?"), "| url:", page.url().slice(-60));
  await t.shot("reopened");
};

/** Phone width: Issue's list, the rail on the gate, H armed, each Sheet; no sideways scroll. */
steps.phone = async (t) => {
  const { page, say } = t;
  for (const id of ["A1", "B1", "C1", "G2", "H2", "L1"]) {
    await t.tab(id);
    say(id, "sideways:", await t.wide());
  }
  await t.tab("B1");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("ic102");
  await t.wait(500);
  await page.keyboard.press("Enter");
  await t.wait(1200);
  say("gate found, sideways:", await t.wide(), "| rail:", (await t.rail()).slice(0, 160));
  await t.shot("gate");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("issue");
  await t.wait(500);
  await page.keyboard.press("Enter");
  await t.wait(2500);
  say("issue open, sideways:", await t.wide(), "| warn:", (await page.locator(".print-warn").allInnerTexts()).join(" / ").replace(/\s+/g, " ").slice(0, 200));
  await t.shot("issue");
};
