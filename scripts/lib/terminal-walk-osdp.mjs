// Example 1 of the terminal editor walk: the Wiegand reader of A2 edited into
// an OSDP reader (no OSDP part in the library), with undo and redo after each kind of step.
import { addAndEdit, centerOf, dragTo, editorFacts, focusClose, settle, undoRedo } from "./terminal-walk-kit.mjs";

const OSDP = ["RS-485 A", "RS-485 B", "+12 VDC", "GND"];

async function deleteRow(page, name) {
  await page.click(`[data-terminal-editor] [data-te-delete="${name}"]`);
  await settle(page);
  const confirm = page.locator(`[data-terminal-editor] [data-te-unland-delete="${name}"]`);
  if (await confirm.count()) {
    await confirm.click();
    await settle(page);
    return true;
  }
  return false;
}

export async function checkOsdp(ctx, page) {
  await addAndEdit(page, "lib-door-a2", "CR");
  const facts = () => editorFacts(page);
  const start = await facts();
  ctx.report("osdp-opens-on-wiegand", start.names.length === 10 && start.names[0] === "+VDC", { names: start.names });
  await ctx.shot(page, "osdp-1-wiegand");

  // Delete: a wired terminal asks first and offers to unland; a bare one goes at once.
  await page.click('[data-terminal-editor] [data-te-delete="LED (GRN)"]');
  await settle(page);
  const asked = await page.evaluate(() => document.querySelector("[data-terminal-editor] .te-confirm")?.textContent?.trim() ?? "");
  ctx.report("osdp-delete-wired-asks", /Orange of L1 is landed on LED \(GRN\)/.test(asked), { asked });
  await ctx.shot(page, "osdp-2-delete-asks");
  await page.click('[data-terminal-editor] [data-te-unland-delete="LED (GRN)"]');
  await settle(page);
  const asked2 = [];
  for (const name of ["Beeper", "Hold", "LED (RED)", "Tamper 2", "Tamper 1"]) asked2.push(await deleteRow(page, name));
  let now = await facts();
  ctx.report("osdp-deleted-six", now.names.join("|") === "+VDC|Ground (RTN)|Data 1|Data 0" && asked2.join() === "false,false,true,false,false", { names: now.names, asked: asked2 });
  ctx.report("osdp-warns-landed-nowhere", now.warnings.some((w) => /Orange of L1 is landed nowhere/.test(w)) && now.warnings.some((w) => /Brown of L1/.test(w)), { warnings: now.warnings });
  await focusClose(page);
  await undoRedo(page, ctx, "osdp-delete", async () => (await facts()).names);

  // Rename: type, Enter goes to the same field on the next row.
  await page.click('[data-terminal-editor] [data-te-key="name:+VDC"]');
  for (const word of ["+12 VDC", "GND", "RS-485 A", "RS-485 B"]) {
    await page.keyboard.press("Control+a");
    await page.keyboard.type(word);
    await page.keyboard.press("Enter");
    await settle(page, 200);
  }
  now = await facts();
  ctx.report("osdp-renamed", now.names.join("|") === "+12 VDC|GND|RS-485 A|RS-485 B", { names: now.names, focus: now.focus });
  ctx.report("osdp-rename-keeps-landings", now.landings.slice(0, 4).join("|") === "Red>+12 VDC|Black>GND|White>RS-485 A|Green>RS-485 B", { landings: now.landings });
  await focusClose(page);
  await undoRedo(page, ctx, "osdp-rename", async () => (await facts()).names);

  // Reorder: RS-485 A dragged along the box in the picture, RS-485 B by its row grip.
  const a = await centerOf(page, '[data-te-term="RS-485 A"]');
  const first = await centerOf(page, '[data-te-term="+12 VDC"]');
  await dragTo(page, a, { x: first.x - 4, y: first.y });
  const grip = await centerOf(page, '[data-te-grip="RS-485 B"]');
  const row1 = await page.locator("[data-terminal-editor] tr[data-te-index='1']").boundingBox();
  await dragTo(page, grip, { x: grip.x, y: row1.y + 4 });
  now = await facts();
  ctx.report("osdp-reordered-by-drag", now.names.join("|") === OSDP.join("|"), { names: now.names });
  await focusClose(page);
  await undoRedo(page, ctx, "osdp-reorder", async () => (await facts()).names);
  await ctx.shot(page, "osdp-3-renamed-reordered");

  // Conductors: the two LED wires go (OSDP's L1 has four), then a re-land by dropdown and by dragging the wire end.
  for (const id of ["L1#5", "L1#4"]) {
    await page.click(`[data-terminal-editor] [data-te-drop-conductor="${id}"]`);
    await settle(page);
  }
  const white = page.locator('[data-terminal-editor] [data-te-land="L1#2"]');
  const bKey = await white.evaluate((sel) => [...sel.options].find((o) => o.textContent === "RS-485 B")?.value);
  await white.selectOption(bKey);
  await settle(page, 250);
  now = await facts();
  ctx.report("osdp-two-on-one-warns", now.warnings.some((w) => /RS-485 B on the Card Reader has 2 wires: White of L1 and Green of L1/.test(w)), { warnings: now.warnings });
  await ctx.shot(page, "osdp-4-two-wires-warning");
  await dragTo(page, await centerOf(page, '[data-te-wire="L1#2"]'), await centerOf(page, '[data-te-term="RS-485 A"]'));
  now = await facts();
  ctx.report("osdp-landed-by-drag", now.ok && now.landings.join("|") === "Red>+12 VDC|Black>GND|White>RS-485 A|Green>RS-485 B", { landings: now.landings, warnings: now.warnings });
  await focusClose(page);
  await undoRedo(page, ctx, "osdp-land", async () => (await facts()).landings);

  // Save the result as a library part.
  await page.click("[data-terminal-editor] [data-te-save-as]");
  await settle(page);
  await page.fill('[data-terminal-editor] [data-te-key="save-name"]', "OSDP reader, 4 terminals");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  const lib = await page.evaluate(async () => (await (await fetch("/api/typicals-library")).json()).library);
  const saved = (lib.parts ?? []).find((p) => p.name === "OSDP reader, 4 terminals");
  ctx.report("osdp-saved-to-library", saved?.part.terminals.map((t) => t.text ?? t.name).join("|") === OSDP.join("|"), { saved: saved?.id });
  await page.click("[data-terminal-editor] details[data-te-whole] > summary");
  await settle(page, 300);
  await ctx.shot(page, "osdp-5-done-whole-diagram");
}
