// Round 7, keyboard only: a dock menu opened from its caret, the shortcut
// sheet spelled from the keymap, a two-line Description typed, and a Notes
// frame placed by its typed command, all without the mouse.

const active = (page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    return a ? { tag: a.tagName, flyout: a.dataset?.flyout ?? null, edit: a.dataset?.ppEdit ?? null, device: a.dataset?.deviceId ?? null } : null;
  });

async function tabTo(page, test, max = 80) {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press("Tab");
    const at = await active(page);
    if (at && test(at)) return at;
  }
  return null;
}

export async function checkKeyboard(ctx, page, width) {
  // A dock group's caret, then Enter: its menu opens above it, whole, placed by Floating UI.
  await page.focus("[data-desk='sheet']");
  const caret = await tabTo(page, (at) => Boolean(at.flyout && at.flyout.startsWith("g-")));
  if (caret) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    const menu = await page.evaluate((name) => {
      const button = document.querySelector(`[data-flyout="${name}"]`);
      const pop = button.parentElement.querySelector(":scope > .popover");
      const m = pop.getBoundingClientRect();
      const b = button.getBoundingClientRect();
      return { open: !pop.hidden, floated: pop.dataset.float !== undefined, above: m.bottom <= b.top, inside: m.left >= 0 && m.right <= innerWidth && m.top >= 0 };
    }, caret.flyout);
    ctx.report(`keys-flyout-${width}`, menu.open && menu.floated && menu.above && menu.inside, { caret: caret.flyout, ...menu });
    await ctx.shot(page, `keys-flyout-${width}`);
    await page.keyboard.press("Escape");
  } else {
    ctx.report(`keys-flyout-${width}`, false, { why: "no caret in the Tab order" });
  }

  // The shortcut sheet from ?, its Redo row the keymap's spelling, Esc closes it.
  await page.focus("[data-desk='sheet']");
  await page.keyboard.press("Shift+?");
  await page.waitForTimeout(250);
  const rows = await page.$$eval(".keys-row", (list) => Object.fromEntries(list.map((r) => [r.querySelector("dt").textContent, r.querySelector("kbd").textContent])));
  // A Mac's browser spells the command key ⌘ (keymap.ts MOD_TEXT).
  const mod = (await page.evaluate(() => /Mac|iPod|iPhone|iPad/.test(navigator.platform))) ? "⌘" : "Ctrl";
  ctx.report(`keys-sheet-${width}`, rows.Redo === `${mod} Y, ${mod} ⇧ Z` && rows.Undo === `${mod} Z` && rows["Save now"] === `${mod} S`, { redo: rows.Redo, undo: rows.Undo, save: rows["Save now"] });
  await ctx.shot(page, `keys-sheet-${width}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);

  // A Device from the Tab order, Enter into its fields, Tab to Description, two lines typed.
  await page.focus("[data-desk='sheet']");
  const device = await tabTo(page, (at) => Boolean(at.device));
  if (device) {
    // Enter picks it; Enter again edits it, the caret in the panel's first field.
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    const field = (await active(page))?.edit === "device-description" ? await active(page) : await tabTo(page, (at) => at.edit === "device-description", 12);
    if (field) {
      await page.keyboard.press("Control+a");
      await page.keyboard.type("Ceiling mount");
      await page.keyboard.press("Shift+Enter");
      await page.keyboard.type("above the door");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(400);
      const value = await page.$eval('textarea[data-pp-edit="device-description"]', (n) => n.value);
      ctx.report(`keys-description-${width}`, value === "Ceiling mount\nabove the door", { value });
    } else {
      ctx.report(`keys-description-${width}`, false, { why: "Description not in the Tab order" });
    }
  } else {
    ctx.report(`keys-description-${width}`, false, { why: "no Device in the Tab order" });
  }

  // N then Enter: the typed Notes frame command places it in empty paper.
  await page.keyboard.press("Escape");
  await page.focus("[data-desk='sheet']");
  await page.keyboard.press("n");
  await page.waitForTimeout(150);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  const frame = await page.evaluate(() => Boolean(document.querySelector("[data-notes-frame]")));
  ctx.report(`keys-notes-${width}`, frame, { frame });
  await ctx.shot(page, `keys-notes-${width}`);
}
