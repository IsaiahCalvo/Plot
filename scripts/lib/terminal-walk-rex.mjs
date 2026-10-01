// Example 2 of the terminal editor walk: A5's REX motion sensor gets two power
// terminals and L2's red and black land on them; then reload, phone and keyboard-only.
import { addAndEdit, centerOf, dragTo, editorFacts, focusClose, overflow, settle, undoRedo } from "./terminal-walk-kit.mjs";
import { openJob } from "./oss-walk-kit.mjs";
import { openPane } from "./typicals-walk-kit.mjs";

const REX = "Relay 1 NO|Relay 1 C|Power +|Power −";
const LANDED = "White>Relay 1 NO|Green>Relay 1 C|Red>Power +|Black>Power −";

export async function checkRex(ctx, page) {
  await addAndEdit(page, "lib-door-a5", "REX");
  const facts = () => editorFacts(page);
  let now = await facts();
  ctx.report("rex-opens-relay-only", now.names.join("|") === "Relay 1 NO|Relay 1 C" && now.ok, { names: now.names, landings: now.landings });
  await ctx.shot(page, "rex-1-relay-only");
  await page.click("[data-terminal-editor] [data-te-add]");
  await settle(page, 200);
  await page.keyboard.type("Power +");
  await page.keyboard.press("Control+Enter");
  await settle(page, 250);
  await page.keyboard.type("Power −");
  await page.keyboard.press("Enter");
  await settle(page, 250);
  now = await facts();
  ctx.report("rex-added-two", now.names.join("|") === REX, { names: now.names, focus: now.focus });
  await focusClose(page);
  await undoRedo(page, ctx, "rex-add", async () => (await facts()).names);
  // Red: drag its loose end onto Power +. Black: the dropdown.
  await dragTo(page, await centerOf(page, '[data-te-wire="L2#2"]'), await centerOf(page, '[data-te-term="Power +"]'));
  const black = page.locator('[data-terminal-editor] [data-te-land="L2#3"]');
  await black.selectOption(await black.evaluate((sel) => [...sel.options].find((o) => o.textContent === "Power −")?.value));
  await settle(page, 250);
  now = await facts();
  ctx.report("rex-power-landed", now.ok && now.landings.join("|") === LANDED, { landings: now.landings, warnings: now.warnings });
  await focusClose(page);
  await undoRedo(page, ctx, "rex-land", async () => (await facts()).landings);
  await page.click("[data-terminal-editor] details[data-te-whole] > summary");
  await settle(page, 300);
  await ctx.shot(page, "rex-2-powered");
  await page.click("[data-terminal-editor] [data-te-key='done']");
}

/** Saved to the .plt: reload the job and the edits are still there. */
export async function checkReload(ctx, page, baseUrl) {
  await page.waitForTimeout(1500);
  await openJob(page, baseUrl);
  await openPane(page, "typicals");
  const a5 = page.locator("[data-ty-open]", { hasText: "REX" });
  await a5.click();
  await page.click('[data-ty-terminals="REX"]');
  await settle(page, 300);
  const rex = await editorFacts(page);
  await page.keyboard.press("Escape");
  await page.locator("[data-ty-open]", { hasText: "Wiegand" }).click();
  await page.click('[data-ty-terminals="CR"]');
  await settle(page, 300);
  const cr = await editorFacts(page);
  ctx.report("reload-keeps-both", rex.names.join("|") === REX && rex.landings.join("|") === LANDED && cr.names.join("|") === "RS-485 A|RS-485 B|+12 VDC|GND", { rex: rex.names, cr: cr.names });
  await ctx.shot(page, "reload-osdp");
}

/**
 * The phone has no rail button for the Typicals panel (it opens from a detail
 * Sheet's column), so the A5 copy is set up wide and the editor is then used
 * at 390 wide with touch.
 */
export async function checkPhone(ctx, page) {
  await addAndEdit(page, "lib-door-a5", "REX");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const o = await overflow(page);
  ctx.report("phone-fits", o.page <= 0 && (o.dialogRight ?? 1) <= 0, o);
  await ctx.shot(page, "phone-1-open");
  await page.tap("[data-terminal-editor] [data-te-add]");
  await settle(page, 250);
  await page.keyboard.type("Power +");
  await page.keyboard.press("Enter");
  await settle(page, 250);
  const red = page.locator('[data-terminal-editor] [data-te-land="L2#2"]');
  await red.selectOption(await red.evaluate((sel) => [...sel.options].find((o) => o.textContent === "Power +")?.value));
  await settle(page, 250);
  const now = await editorFacts(page);
  ctx.report("phone-add-and-land", now.names.includes("Power +") && now.landings.includes("Red>Power +"), { names: now.names, landings: now.landings });
  await ctx.shot(page, "phone-2-landed", { fullPage: false });
  await page.locator("[data-terminal-editor] .te-left").evaluate((el) => el.scrollIntoView({ block: "end" }));
  await page.locator("[data-terminal-editor] .te-body").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await ctx.shot(page, "phone-3-table");
}
