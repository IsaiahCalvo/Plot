// Shared pieces of the terminal editor walk (`scripts/terminal-editor-walk.mjs`).
import { openPane } from "./typicals-walk-kit.mjs";

/** Copy a library Typical into the job (it opens in the panel) and open one part's terminal editor. */
export async function addAndEdit(page, libraryId, partId) {
  await openPane(page, "typicals");
  const lib = page.locator("details[data-ty-fold=library]");
  if (!(await lib.evaluate((el) => el.open))) await page.click("details[data-ty-fold=library] > summary");
  const add = page.locator(`[data-ty-copy="${libraryId}"]`);
  if (await add.isEnabled()) await add.click();
  else await page.click(`[data-ty-open]:has-text("${libraryId === "lib-door-a2" ? "Wiegand" : "REX"}")`);
  await page.waitForTimeout(300);
  await page.click(`[data-ty-terminals="${partId}"]`);
  await page.waitForSelector("[data-terminal-editor] .te-dialog");
  await page.waitForTimeout(150);
}

/** What the editor shows: terminal names in order, conductor landings, warnings, caret. */
export function editorFacts(page) {
  return page.evaluate(() => {
    const root = document.querySelector("[data-terminal-editor]");
    if (!root) return null;
    const names = [...root.querySelectorAll(".te-terminals tbody tr[data-te-row] [data-te-key^='name:']")].map((el) => el.value);
    const landings = [...root.querySelectorAll(".te-conductors tbody tr")].map((tr) => {
      const cells = tr.querySelectorAll("td");
      const sel = tr.querySelector("select");
      return `${cells[1]?.textContent}>${sel?.selectedOptions[0]?.textContent ?? ""}`;
    });
    const warnings = [...root.querySelectorAll(".te-warning span")].map((el) => el.textContent);
    const active = document.activeElement;
    return { names, landings, warnings, focus: active?.dataset?.teKey ?? active?.tagName ?? null, ok: Boolean(root.querySelector(".te-ok")) };
  });
}

/** Wait for the editor's repaint after an edit (it repaints on the next tick). */
export const settle = (page, ms = 120) => page.waitForTimeout(ms);

export async function undoRedo(page, ctx, name, read) {
  const before = JSON.stringify(await read());
  await page.keyboard.press("Control+z");
  await settle(page, 250);
  const undone = JSON.stringify(await read());
  await page.keyboard.press("Control+y");
  await settle(page, 250);
  const redone = JSON.stringify(await read());
  ctx.report(`${name}-undo-redo`, undone !== before && redone === before, { before, undone });
}

/** The center of an SVG hit target in the live picture, in page pixels. */
export async function centerOf(page, selector) {
  const box = await page.locator(`[data-terminal-editor] ${selector}`).first().boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

/** Drag with real pointer moves, a few steps, as a hand would. */
export async function dragTo(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(from.x + ((to.x - from.x) * i) / 6, from.y + ((to.y - from.y) * i) / 6);
  await page.mouse.up();
  await settle(page, 250);
}

/** A focused button, when the caret is in an unchanged field, so Ctrl+Z is the job's undo. */
export async function focusClose(page) {
  await page.focus("[data-terminal-editor] [data-te-key='close']");
}

/** No element wider than the window (the phone check). */
export function overflow(page) {
  return page.evaluate(() => {
    const dialog = document.querySelector("[data-terminal-editor] .te-dialog")?.getBoundingClientRect();
    return { page: document.documentElement.scrollWidth - window.innerWidth, dialogRight: dialog ? Math.round(dialog.right - window.innerWidth) : null };
  });
}
