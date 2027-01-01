import "../styles/text-tools.css";
import { countedText, hasWords, orderWordShapes, requireCountOptions, TEXT_CASES, type CountOrder, type CountPlace, type TextCase, type TextCountOptions } from "../document/text-tools.ts";
import type { PickItem } from "../document/model.ts";
import type { Shape } from "../document/shapes.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { currentItems, editDesk, say, sendVerb } from "./edit-command.ts";

/**
 * The desk side of TCASE and TCOUNT (text-tools.ts). Right-click a pick with Text boxes or Callouts for
 * Change case and Number text boxes; the typed TCASE and TCOUNT open the same choices as a dialog, as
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

type CountForm = { order: CountOrder; start: string; step: string; prefix: string; suffix: string; place: CountPlace };
let lastCount: CountForm = { order: "rows", start: "1", step: "1", prefix: "", suffix: "", place: "replace" };

const ORDERS: readonly (readonly [CountOrder, string])[] = [["rows", "Left to right, then down"], ["columns", "Top to bottom, then right"], ["pick", "The order you picked"]];
const PLACES: readonly (readonly [CountPlace, string])[] = [["replace", "In place of the text"], ["front", "In front of the text"], ["behind", "Behind the text"]];

/** The form's numbers as options, or the reason they don't work. Start "01" pads every number to two figures. */
export function countOptionsOf(form: CountForm): TextCountOptions | string {
  const start = form.start.trim() || "1";
  const step = form.step.trim() || "1";
  if (!/^-?\d+$/.test(start) || !/^-?\d+$/.test(step)) return "Type whole numbers for Start and Step";
  const padded = start.replace(/^-/, "");
  const options = { start: Number(start), step: Number(step), place: form.place, prefix: form.prefix, suffix: form.suffix, ...(padded.length > 1 && padded.startsWith("0") ? { digits: padded.length } : {}) };
  try {
    return requireCountOptions(options);
  } catch (error) {
    return error instanceof Error ? error.message : "Check Start and Step";
  }
}

function readForm(box: HTMLElement): CountForm {
  const value = (name: string) => box.querySelector<HTMLInputElement>(`[data-tt="${name}"]`)?.value ?? "";
  const radio = (name: string) => box.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value ?? "";
  return { order: radio("tt-order") as CountOrder, place: radio("tt-place") as CountPlace, start: value("start"), step: value("step"), prefix: value("prefix"), suffix: value("suffix") };
}

function wordsOf(shape: Shape): string {
  return shape.geom.kind === "text" || shape.geom.kind === "callout" ? shape.geom.text : "";
}

/** Typed TCOUNT, or Number text boxes on the right-click menu. */
export function openTextCount(): void {
  if (!editDesk()) return;
  const shapes = pickedWordShapes();
  if (shapes.length === 0) {
    say("Pick the Text boxes to number, then type TCOUNT", "error");
    return;
  }
  const f = lastCount;
  const radio = (name: string, key: string, label: string, on: boolean) => `<label><input type="radio" name="${name}" value="${key}" ${on ? "checked" : ""} /> ${esc(label)}</label>`;
  const field = (name: string, label: string, kind: string, value: string, hint = "") =>
    `<label>${label}<input data-tt="${name}" data-kind="${kind}" value="${esc(value)}" spellcheck="false" autocomplete="off" ${hint ? `placeholder="${esc(hint)}"` : ""} aria-label="${label}" /></label>`;
  const dialog = showDialog(`
    <div class="dialog qselect tt-dialog" role="dialog" aria-modal="true" aria-labelledby="tt-count-title">
      <h2 id="tt-count-title">Number text boxes</h2>
      <p class="tt-scope">${shapes.length === 1 ? "The box you picked" : `The ${shapes.length} boxes you picked`}</p>
      <fieldset class="qselect-how tt-stack"><legend>Order</legend>${ORDERS.map(([key, label]) => radio("tt-order", key, label, key === f.order)).join("")}</fieldset>
      <div class="qselect-grid">
        ${field("start", "Start", "whole", f.start, "1")}${field("step", "Step", "signed", f.step, "1")}
        ${field("prefix", "Before the number", "name", f.prefix, "None, or RM")}${field("suffix", "After the number", "name", f.suffix, "None, or A")}
      </div>
      <fieldset class="qselect-how tt-stack"><legend>Put the number</legend>${PLACES.map(([key, label]) => radio("tt-place", key, label, key === f.place)).join("")}</fieldset>
      <p class="tt-preview" data-tt-preview aria-live="polite"></p>
      ${actions}
    </div>`, "data-text-count", (box) => {
    const form = readForm(box);
    const options = countOptionsOf(form);
    if (typeof options === "string") {
      say(options, "error");
      return;
    }
    lastCount = form;
    close();
    const ids = orderWordShapes(shapes, form.order);
    sendVerb({ verb: "textCount", items: asItems(ids), options }, `Numbered ${ids.length === 1 ? "1 box" : `${ids.length} boxes`}`, false);
  });
  const preview = (): void => {
    const node = dialog.querySelector<HTMLElement>("[data-tt-preview]");
    if (!node) return;
    const form = readForm(dialog);
    const options = countOptionsOf(form);
    if (typeof options === "string") {
      node.textContent = options;
      node.classList.add("is-error");
      return;
    }
    const byId = new Map(shapes.map((shape) => [shape.id, shape]));
    const ids = orderWordShapes(shapes, form.order);
    const first = ids.slice(0, 3).map((id, index) => `“${countedText(wordsOf(byId.get(id)!), index, options).replace(/\s+/g, " ")}”`);
    node.textContent = `You get ${first.join(", ")}${ids.length > 3 ? " and so on" : ""}`;
    node.classList.remove("is-error");
  };
  dialog.addEventListener("input", preview);
  dialog.addEventListener("change", preview);
  preview();
  dialog.querySelector<HTMLInputElement>('[data-tt="start"]')?.select();
}

let installed = false;

export function installTextTools(): void {
  if (installed) return;
  installed = true;
  registerCommand({ id: "text-case", label: "Change case", icon: "textCase", alias: "TCASE", words: "tcase case upper lower title sentence capitals caps text callout", run: openTextCase });
  registerCommand({ id: "text-count", label: "Number text boxes", icon: "renumber", alias: "TCOUNT", words: "tcount number count text boxes rooms sequence 1 2 3", run: openTextCount });
}
