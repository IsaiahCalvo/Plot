// The tools walk's Tool sets checks (`scripts/tools-walk.mjs`).
import { armTool, clickAt, panelText, readJob, sheetOf, settings, viewportMapper, waitForJob, waitSettings } from "./tools-checks.mjs";

const active = (s) => s.toolSets.find((t) => t.id === s.activeSetId);

async function save(page) {
  await page.click("[data-toolset-save]");
  await page.waitForTimeout(250);
}

async function rename(page, name) {
  const field = page.locator("[data-toolset-name]");
  await field.fill(name);
  await field.press("Enter");
  await page.waitForTimeout(300);
}

export async function checkToolSets(ctx, page, file) {
  await armTool(page, "line");
  await page.click('[data-next-paint="color"][data-value="#d32f2f"]');
  await save(page);
  await armTool(page, "cloud");
  await page.click('[data-next-paint="color"][data-value="#1e6fd9"]');
  await page.selectOption('select[data-next-paint="dash"]', "dash");
  await save(page);
  let s = await waitSettings(ctx, (x) => active(x)?.presets.length === 2);
  ctx.report("two-tools-saved", active(s)?.presets.map((p) => p.label).join(" | ") === "Line · Red | Cloud · Blue dashed", { presets: active(s)?.presets.map((p) => p.label) });
  await save(page);
  const again = await panelText(page);
  ctx.report("same-tool-twice-refused", /already has this tool/.test(again), { text: again.slice(-160) });
  await ctx.shot(page, "two-tools");

  // A new set opens with its name ready to type.
  await page.keyboard.press("Escape");
  await armTool(page, "select");
  await page.click("[data-toolset-new]");
  await page.waitForTimeout(300);
  const focused = await page.evaluate(() => document.activeElement?.matches("[data-toolset-name]") ?? false);
  ctx.report("new-set-name-ready", focused, { focused });
  await rename(page, "Site walk");
  s = await waitSettings(ctx, (x) => x.toolSets.length === 2 && active(x)?.name === "Site walk");
  ctx.report("new-set-named", active(s)?.name === "Site walk" && active(s)?.presets.length === 0, { sets: s.toolSets.map((t) => t.name) });
  await ctx.shot(page, "new-set");

  // Blank name: refused, the set keeps its name.
  await page.click("[data-toolset-rename]");
  await page.waitForTimeout(200);
  await rename(page, "   ");
  const blank = await panelText(page);
  s = await settings(ctx);
  ctx.report("blank-name-refused", /Type a name for the Tool set/.test(blank) && active(s)?.name === "Site walk", { name: active(s)?.name });
  await ctx.shot(page, "blank-name");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  // Switch back, then draw with a saved tool.
  const mine = s.toolSets.find((t) => t.name === "My tools");
  await page.selectOption("[data-toolset-switch]", mine.id);
  await page.waitForTimeout(300);
  const back = await page.locator("[data-selection-section] [data-toolset-use]").count();
  ctx.report("switch-shows-presets", back === 2, { back });
  const cloud = (await settings(ctx)).toolSets.find((t) => t.name === "My tools").presets.find((p) => p.tool === "cloud");
  await page.click(`[data-selection-section] [data-toolset-use="${cloud.id}"]`);
  await page.waitForTimeout(300);
  const before = sheetOf(readJob(file))?.shapes.length ?? 0;
  const vp = await viewportMapper(page);
  await clickAt(page, vp, 10, 11);
  await page.mouse.down();
  const end = vp.at(13, 13);
  await page.mouse.move(end.x, end.y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const job = await waitForJob(file, (j) => (sheetOf(j)?.shapes.length ?? 0) > before);
  const drawn = sheetOf(job)?.shapes.at(-1);
  ctx.report("preset-draws-its-paint", drawn?.geom.kind === "cloud" && drawn.stroke.color === "#1e6fd9" && drawn.stroke.dash.length > 0, { kind: drawn?.geom.kind, stroke: drawn?.stroke });
  await ctx.shot(page, "drew-with-preset");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // Reload: the sets and the active one come back.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(600);
  const kept = await page.locator("[data-selection-section] [data-toolset-use]").count();
  const setName = await page.locator("[data-toolset-switch] option:checked").textContent();
  ctx.report("sets-survive-reload", kept === 2 && setName === "My tools", { kept, setName });

  // Duplicate, move up, delete the active set, and the last set stays.
  await page.click("[data-toolset-duplicate]");
  s = await waitSettings(ctx, (x) => x.toolSets.length === 3);
  ctx.report("duplicate-copies-tools", active(s)?.name === "My tools copy" && active(s)?.presets.length === 2, { sets: s.toolSets.map((t) => t.name) });
  await page.click('[data-toolset-move="-1"]');
  s = await waitSettings(ctx, (x) => x.toolSets[0]?.name === "My tools copy");
  ctx.report("move-up", s.toolSets.map((t) => t.name).join(",") === "My tools copy,My tools,Site walk", { order: s.toolSets.map((t) => t.name) });
  await page.click("[data-toolset-delete]");
  await page.waitForTimeout(200);
  await ctx.shot(page, "delete-confirm");
  await page.click("[data-toolset-delete-yes]");
  s = await waitSettings(ctx, (x) => x.toolSets.length === 2);
  ctx.report("delete-active-picks-neighbor", s.toolSets.length === 2 && active(s)?.name === "My tools", { active: active(s)?.name });
  for (const name of ["Site walk"]) {
    const set = s.toolSets.find((t) => t.name === name);
    await page.selectOption("[data-toolset-switch]", set.id);
    await page.waitForTimeout(200);
    await page.click("[data-toolset-delete]");
    await page.click("[data-toolset-delete-yes]");
  }
  s = await waitSettings(ctx, (x) => x.toolSets.length === 1);
  const lastOff = await page.locator("[data-toolset-delete]").isDisabled();
  ctx.report("last-set-stays", s.toolSets.length === 1 && lastOff, { sets: s.toolSets.length, lastOff });
  await ctx.shot(page, "one-set-left");
}

export async function checkToolSetsPhone(ctx, page) {
  // A set saved on the desk, read on the phone.
  const preset = { id: "p-cloud", tool: "cloud", label: "Cloud · Red", paint: { stroke: { weightIn: 0.02, dash: [], color: "#d32f2f" } } };
  const body = { settings: { version: 1, paint: {}, toolSets: [{ id: "s1", name: "Site walk", presets: [preset] }], activeSetId: "s1" } };
  await fetch(`${ctx.baseUrl}/api/tool-settings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(500);
  await page.click('[data-phone-stop="tools"]');
  await page.waitForTimeout(300);
  const tile = page.locator('.phone-tools [data-toolset-use="p-cloud"]');
  const box = await tile.boundingBox().catch(() => null);
  ctx.report("phone-tools-show-set", Boolean(box && box.x >= 0 && box.x + box.width <= 390), { box });
  await ctx.shot(page, "phone-tools-drawer");
  await tile.click();
  await page.waitForTimeout(400);
  const open = await page.locator('[data-phone-drawer="tools"]').isVisible().catch(() => false);
  const cloudOn = await page.evaluate(() => document.querySelector("[data-dock-slot]")?.getAttribute("data-slot-shows"));
  ctx.report("phone-tap-arms-and-closes", !open && cloudOn === "command", { open, cloudOn });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ctx.report("phone-no-side-scroll", wide, {});
  await ctx.shot(page, "phone-armed");
}
