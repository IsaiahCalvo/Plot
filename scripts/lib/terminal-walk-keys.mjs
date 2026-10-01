// Keyboard only in the terminal editor: open, add, rename, move, kind, land,
// delete with its question, undo and redo, and Escape out, never the mouse.
import { editorFacts, settle } from "./terminal-walk-kit.mjs";
import { openPane } from "./typicals-walk-kit.mjs";

async function tabTo(page, prefix, max = 60) {
  for (let i = 0; i < max; i++) {
    const key = await page.evaluate(() => document.activeElement?.dataset?.teKey ?? "");
    if (key.startsWith(prefix)) return true;
    await page.keyboard.press("Tab");
  }
  return false;
}

export async function checkKeyboard(ctx, page) {
  // Setup only: the A5 copy in the job, its form open in the Typicals panel.
  await openPane(page, "typicals");
  await page.click("details[data-ty-fold=library] > summary");
  await page.click('[data-ty-copy="lib-door-a5"]');
  await page.waitForTimeout(300);
  await page.focus('[data-ty-terminals="REX"]');
  await page.keyboard.press("Enter");
  await settle(page, 300);
  let now = await editorFacts(page);
  ctx.report("keys-open-focus-first-name", now?.focus === "name:Relay 1 NO", { focus: now?.focus });
  // Ctrl+Enter adds a row under the caret; Alt+↓ moves it down.
  await page.keyboard.press("Control+Enter");
  await settle(page, 250);
  await page.keyboard.type("Power +");
  await page.keyboard.press("Alt+ArrowDown");
  await settle(page, 250);
  await page.keyboard.press("Control+Enter");
  await settle(page, 250);
  await page.keyboard.type("Power −");
  await page.keyboard.press("Tab");
  await settle(page, 250);
  now = await editorFacts(page);
  ctx.report("keys-add-rename-move", now.names.join("|") === "Relay 1 NO|Relay 1 C|Power +|Power −" && now.focus?.startsWith("kind:"), { names: now.names, focus: now.focus });
  // Kind by typing on the select, then Tab on to the conductors and land by type-ahead.
  await page.keyboard.press("s");
  await settle(page, 250);
  const kind = await page.evaluate(() => document.querySelector("[data-terminal-editor] tr[data-te-index='3'] select")?.value);
  ctx.report("keys-kind", kind === "spring", { kind });
  const reached = await tabTo(page, "land:L2#2");
  await page.keyboard.press("p");
  await settle(page, 300);
  await tabTo(page, "land:L2#3");
  await page.keyboard.press("p");
  await page.keyboard.press("p");
  await settle(page, 300);
  now = await editorFacts(page);
  ctx.report("keys-land-by-typing", reached && now.ok && now.landings.includes("Red>Power +") && now.landings.includes("Black>Power −"), { landings: now.landings, warnings: now.warnings });
  await ctx.shot(page, "keys-1-landed");
  // Undo and redo from the keyboard, the caret on a select that has not changed since.
  await page.keyboard.press("Control+z");
  await settle(page, 300);
  const undone = await editorFacts(page);
  await page.keyboard.press("Control+y");
  await settle(page, 300);
  const redone = await editorFacts(page);
  // Typing "p" twice walked Black through Power + to Power −: one step each, so undo is back on Power +.
  ctx.report("keys-undo-redo", undone.landings.includes("Black>Power +") && redone.landings.includes("Black>Power −") && undone.focus === "land:L2#3", { undone: undone.landings, focus: undone.focus });
  // Ctrl+Delete on a wired terminal asks; Escape keeps it; Escape again closes.
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, "name:Power +");
  await page.keyboard.press("Control+Delete");
  await settle(page, 250);
  now = await editorFacts(page);
  const asked = now.focus === "confirm:Power +";
  await page.keyboard.press("Escape");
  await settle(page, 250);
  now = await editorFacts(page);
  ctx.report("keys-delete-asks-escape-keeps", asked && now.names.includes("Power +"), { focus: now.focus });
  await tabTo(page, "name:Power −");
  await page.keyboard.press("Control+Delete");
  await settle(page, 250);
  await page.keyboard.press("Enter"); // "Delete and unland" has the caret
  await settle(page, 250);
  now = await editorFacts(page);
  ctx.report("keys-delete-unland", !now.names.includes("Power −") && now.warnings.some((w) => /Black of L2 is landed nowhere/.test(w)), { names: now.names, warnings: now.warnings });
  await ctx.shot(page, "keys-2-deleted-warning");
  await page.keyboard.press("Escape");
  await settle(page, 250);
  const closed = await page.evaluate(() => ({ open: Boolean(document.querySelector("[data-terminal-editor]")), focus: document.activeElement?.dataset?.tyTerminals ?? null }));
  ctx.report("keys-escape-closes-back-to-button", !closed.open && closed.focus === "REX", closed);
}
