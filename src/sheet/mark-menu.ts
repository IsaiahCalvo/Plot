import { applyPageTargets } from "../document/apply-pages.ts";
import { artFromShapes } from "../document/custom-symbol.ts";
import { clipOf } from "../document/edit-arrange.ts";
import { markFormatOf, type MarkFormat } from "../document/edit-matchprop.ts";
import { picksOn } from "../document/edit-shared.ts";
import { isShapeLocked } from "../document/mark-facts.ts";
import type { PickItem, PlotAction } from "../document/model.ts";
import type { Shape } from "../document/shapes.ts";
import { allSheets } from "../document/sheet.ts";
import { customBlock } from "../shell/custom-block-import.ts";
import { homePrompt, openHomeDialog } from "../shell/home-dialog.ts";
import { expandProps } from "../shell/props-fold.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { middleOf } from "./edit-commit.ts";
import { editDesk, say, send, sendVerb } from "./edit-command.ts";
import { sheetHost } from "./sheet-manage.ts";

/**
 * The rows Survey's mark menu has and Plot's did not (KAL-1001): Copy format,
 * Paste format, Save as Custom Block, Apply to pages, Flip, Edit subject, Edit
 * note and Lock. The menu itself is context-menu.ts.
 */

let format: MarkFormat | null = null;

export function shapesOf(pick: readonly PickItem[]): Shape[] {
  const ids = new Set(pick.filter((item) => item.kind === "shape").map((item) => item.id));
  return editDesk()?.sheet.shapes.filter((shape) => ids.has(shape.id)) ?? [];
}

export function hasFormat(): boolean {
  return format !== null;
}

export function copyFormat(shape: Shape): void {
  format = markFormatOf(shape);
  say("Format copied");
}

export function pasteFormat(pick: readonly PickItem[]): void {
  if (!format) return say("Copy a format first");
  sendVerb({ verb: "pasteFormat", items: pick, format }, "Format pasted", false);
}

/** About the middle of the pick: left to right, or top to bottom. Words stay readable, as Mirror keeps them. */
export function flipPick(pick: readonly PickItem[], way: "h" | "v"): void {
  const d = editDesk();
  if (!d) return;
  const a = middleOf(picksOn(d.sheet, d.document.devices, pick));
  const b = way === "h" ? { xIn: a.xIn, yIn: a.yIn + 1 } : { xIn: a.xIn + 1, yIn: a.yIn };
  sendVerb({ verb: "mirror", items: pick, a, b, copy: false }, way === "h" ? "Flipped left to right" : "Flipped top to bottom", false);
}

/** Locks or unlocks the marks themselves; their Layer's own lock stays as it is. */
export function lockPick(pick: readonly PickItem[], locked: boolean): void {
  const d = editDesk();
  const shapes = shapesOf(pick);
  if (!d || shapes.length === 0) return;
  const what = shapes.length === 1 ? "Annotation" : `${shapes.length} annotations`;
  send({ type: "setMarkFacts", sheetId: d.sheet.id, shapeIds: shapes.map((shape) => shape.id), facts: { locked } }, `${what} ${locked ? "locked" : "unlocked"}`, false);
}

export function lockedMarksOnPage(): Shape[] {
  return editDesk()?.sheet.shapes.filter((shape) => shape.locked) ?? [];
}

/** Every locked mark and every locked Layer on the open Page, as one undo step. */
export function unlockPage(): void {
  const d = editDesk();
  if (!d) return;
  const marks = lockedMarksOnPage().map((shape) => shape.id);
  const actions: PlotAction[] = [
    ...(marks.length > 0 ? [{ type: "setMarkFacts" as const, sheetId: d.sheet.id, shapeIds: marks, facts: { locked: false } }] : []),
    ...(d.sheet.layerStates ?? []).filter((state) => state.locked).map((state) => ({ type: "setSheetLayerLocked" as const, sheetId: d.sheet.id, layerId: state.layerId, locked: false })),
  ];
  if (actions.length > 0) sheetHost.peek()?.run(actions, "Unlock all", "Everything on this Page is unlocked");
}

/** Edit subject and Edit note open the Properties panel on that field, as Survey's do. */
export function editMarkWords(field: "shape-subject" | "shape-note"): void {
  expandProps();
  const go = (tries: number): void => {
    const box = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-pp-edit="${field}"]`);
    if (box) {
      box.scrollIntoView({ block: "nearest" });
      box.focus();
      box.select();
    } else if (tries > 0) requestAnimationFrame(() => go(tries - 1));
  };
  requestAnimationFrame(() => go(20));
}

/** Asks for a name, then the marks are a Custom Block in the Template. */
export function saveAsBlock(pick: readonly PickItem[]): void {
  const shapes = shapesOf(pick);
  if (shapes.length === 0) return;
  // Not window.prompt: the desktop app has none.
  void homePrompt({ title: "Save as Custom Block", label: "Block name", value: "", confirm: "Save" }).then((name) => {
    if (!name) return;
    try {
      send(customBlock(name, artFromShapes(shapes)), `Saved ${name} as a custom block`, false);
    } catch (error) {
      say(failureWords("Could not save the selection.", error), "error");
    }
  });
}

/** Survey's Apply to pages: a copy of the picked marks at the same spot on other pages, one undo step. */
export function applyToPages(pick: readonly PickItem[]): void {
  const d = editDesk();
  const shapes = shapesOf(pick);
  if (!d || shapes.length === 0) return;
  const source = d.sheet.id;
  const pageIds = allSheets(d.document).map((sheet) => sheet.id);
  const items = shapes.map((shape) => ({ kind: "shape" as const, id: shape.id }));
  const clip = clipOf({ shapes, devices: [] });
  let mode: "all" | "pages" = "all";
  let tried = false;
  const dialog = openHomeDialog({
    title: "Apply to pages",
    message: `A copy of ${shapes.length === 1 ? "this mark" : `these ${shapes.length} marks`} goes in the same spot on each page.`,
    form: true,
    bodyHtml: `<div class="home-seg apply-pages-seg" role="radiogroup" aria-label="Which pages"><button type="button" role="radio" aria-checked="true" data-apply-mode="all" autofocus>All pages</button><button type="button" role="radio" aria-checked="false" data-apply-mode="pages">Pages</button></div>
      <div data-apply-field hidden><label class="home-dialog-label" for="apply-pages-field">Pages, such as B02-B05, D01</label><input id="apply-pages-field" class="home-dialog-field" data-kind="code" type="text" autocomplete="off" spellcheck="false" aria-label="Pages" /></div>
      <div class="apply-pages-error" role="alert" data-apply-error hidden></div>`,
    footerHtml: `<button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary"></button>`,
  });
  const field = dialog.card.querySelector<HTMLInputElement>("#apply-pages-field")!;
  const ok = dialog.card.querySelector<HTMLButtonElement>("button[type=submit]")!;
  const errorLine = dialog.card.querySelector<HTMLElement>("[data-apply-error]")!;
  const target = () => applyPageTargets({ mode, text: field.value, pageIds, source });
  const paint = (): void => {
    const now = target();
    const shown = now.error !== null && (tried || mode === "all");
    ok.textContent = now.error ? "Apply" : `Apply to ${now.pages.length === 1 ? "1 page" : `${now.pages.length} pages`}`;
    ok.disabled = shown;
    errorLine.hidden = !shown;
    errorLine.textContent = shown ? now.error : "";
    dialog.card.querySelector<HTMLElement>("[data-apply-field]")!.hidden = mode === "all";
    dialog.card.querySelectorAll<HTMLElement>("[data-apply-mode]").forEach((button) => button.setAttribute("aria-checked", String(button.dataset.applyMode === mode)));
  };
  dialog.card.querySelectorAll<HTMLElement>("[data-apply-mode]").forEach((button) =>
    button.addEventListener("click", () => {
      mode = button.dataset.applyMode === "pages" ? "pages" : "all";
      tried = false;
      paint();
      if (mode === "pages") field.focus();
    }),
  );
  field.addEventListener("input", () => {
    tried = false;
    paint();
  });
  dialog.card.querySelector("[data-home-dialog-cancel]")?.addEventListener("click", () => dialog.close());
  dialog.card.addEventListener("submit", (event) => {
    event.preventDefault();
    tried = true;
    const { pages, error } = target();
    if (error) return paint();
    dialog.close();
    const actions: PlotAction[] = pages.map((sheetId) => ({ type: "editVerb", sheetId, edit: { verb: "paste", clip, dxIn: 0, dyIn: 0 } }));
    sheetHost.peek()?.run([...actions, { type: "selectItems", sheetId: source, items }], "Apply to pages", `Put on ${pages.length === 1 ? "1 page" : `${pages.length} pages`}`);
  });
  paint();
}

/** True when every picked mark holds its own lock. */
export function pickLocked(pick: readonly PickItem[]): boolean {
  const shapes = shapesOf(pick);
  return shapes.length > 0 && shapes.every((shape) => shape.locked);
}

/** True when a mark in the pick can't be changed now, by its own lock or its Layer's. */
export function pickHeld(pick: readonly PickItem[]): boolean {
  const d = editDesk();
  return d !== null && shapesOf(pick).some((shape) => isShapeLocked(d.sheet, shape));
}
