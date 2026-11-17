import "../styles/text-tools.css";
import { hasWords, TEXT_CASES, type TextCase } from "../document/text-tools.ts";
import type { PickItem } from "../document/model.ts";
import type { Shape } from "../document/shapes.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { currentItems, editDesk, say, sendVerb } from "./edit-command.ts";

/**
 * The desk side of TCASE (text-tools.ts). Right-click a pick with Text boxes or Callouts for
 * Change case; the typed TCASE opens the same choices as a dialog, as
 * AutoCAD's Express Tools do. Each is one edit, so one Undo puts every box back.
 */

const CASE_WORD: Record<TextCase, string> = { upper: "UPPER CASE", lower: "lower case", title: "Title Case", sentence: "Sentence case" };

/** The picked Text boxes and Callouts, in the order you picked them. */
export function pickedWordShapes(): Shape[] {
  const d = editDesk();
  if (!d) return [];
  const byId = new Map(d.sheet.shapes.map((shape) => [shape.id, shape]));
  return currentItems().flatMap((item) => {
    const shape = item.kind === "shape" ? byId.get(item.id) : undefined;
    return shape && hasWords(shape) ? [shape] : [];
  });
}

const asItems = (ids: readonly string[]): PickItem[] => ids.map((id) => ({ kind: "shape" as const, id }));

export function applyCase(to: TextCase): void {
  const shapes = pickedWordShapes();
  if (shapes.length === 0) {
    say("Pick a Text box or a Callout first", "error");
    return;
  }
  const count = shapes.length === 1 ? "1 box" : `${shapes.length} boxes`;
  sendVerb({ verb: "textCase", items: asItems(shapes.map((s) => s.id)), to }, `${CASE_WORD[to]}: ${count}`, false);
}

let open: HTMLElement | null = null;

function close(): void {
  open?.remove();
  open = null;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** A dialog with this inside it; Esc, Cancel and a click outside close it, Enter runs `apply`. */
function showDialog(inner: string, data: string, apply: (dialog: HTMLElement) => void): HTMLElement {
  close();
  const dialog = document.createElement("div");
  dialog.className = "dialog-backdrop";
  dialog.setAttribute(data, "");
  dialog.innerHTML = inner;
  document.body.append(dialog);
  open = dialog;
  dialog.querySelector("[data-tt-cancel]")?.addEventListener("click", close);
  dialog.querySelector("[data-tt-ok]")?.addEventListener("click", () => apply(dialog));
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); event.stopPropagation(); apply(dialog); }
  });
  return dialog;
}

const actions = `<div class="dialog-actions"><button type="button" class="secondary" data-tt-cancel>Cancel</button><button type="button" data-tt-ok>OK</button></div>`;

let lastCase: TextCase = "upper";

/** Typed TCASE: AutoCAD's Change Text Case dialog, four choices and OK. */
export function openTextCase(): void {
  if (!editDesk()) return;
  const shapes = pickedWordShapes();
  if (shapes.length === 0) {
    say("Pick the Text boxes or Callouts to change, then type TCASE", "error");
    return;
  }
  const radio = (key: TextCase, label: string) => `<label><input type="radio" name="tt-case" value="${key}" ${key === lastCase ? "checked" : ""} /> ${esc(label)}</label>`;
  const dialog = showDialog(`
    <div class="dialog qselect tt-dialog" role="dialog" aria-modal="true" aria-labelledby="tt-case-title">
      <h2 id="tt-case-title">Change case</h2>
      <p class="tt-scope">${shapes.length === 1 ? "The box you picked" : `The ${shapes.length} boxes you picked`}</p>
      <fieldset class="qselect-how tt-stack"><legend>Change the words to</legend>${TEXT_CASES.map((c) => radio(c.key, c.label)).join("")}</fieldset>
      ${actions}
    </div>`, "data-text-case", (box) => {
    const to = box.querySelector<HTMLInputElement>('input[name="tt-case"]:checked')?.value as TextCase | undefined;
    if (!to) return;
    lastCase = to;
    close();
    applyCase(to);
  });
  dialog.querySelector<HTMLInputElement>('input[name="tt-case"]:checked')?.focus();
}

let installed = false;

export function installTextTools(): void {
  if (installed) return;
  installed = true;
  registerCommand({ id: "text-case", label: "Change case", icon: "text", alias: "TCASE", words: "tcase case upper lower title sentence capitals caps text callout", run: openTextCase });
}
