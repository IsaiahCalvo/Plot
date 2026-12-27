import { atRest, fits, isFieldKind, offer, rawMoney, refusalWords, type FieldKind } from "./field-kinds.ts";
import { placeFloating } from "./float.ts";
import { FLOOR_HINT, FLOOR_SHORT } from "../document/floor-label.ts";

/** Fired on a field when a typed key or a paste was refused whole. */
export const REFUSED_KEY = "plot:refused-key";

/**
 * One guard for every field in the window. A field names what it holds with
 * `data-kind` (field-kinds.ts); this file refuses the keys and the pasted
 * characters that kind can never hold, and says why in a small tip under the
 * field, the way a Windows number box does. It never moves the caret, never
 * types for you and never touches a value you did not just change, so the
 * field's own undo, Tab and Enter work as before.
 *
 * It reads `beforeinput`, the one event that covers typing, paste, drop,
 * dictation and spell-check replacement alike, and puts the cleaned text in
 * with the browser's own insert so Ctrl+Z still takes it back out.
 */

const TIP_MS = 2400;

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

let tip: HTMLElement | null = null;
let tipTimer: number | undefined;
let tipFor: Element | null = null;
/** True while the guard's own insert runs, so it is not checked twice. */
let inserting = false;

function fieldOf(target: EventTarget | null): { field: Field; kind: FieldKind } | null {
  if (!(target instanceof HTMLElement)) return null;
  const field = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ? target : target.closest<HTMLElement>("[data-kind][contenteditable]");
  const kind = field?.dataset.kind;
  if (!field || !isFieldKind(kind)) return null;
  if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && (field.readOnly || field.disabled)) return null;
  return { field, kind };
}

/** The field's text on each side of the caret or selection. */
function sides(field: Field): { before: string; after: string } | null {
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    const start = field.selectionStart;
    const end = field.selectionEnd;
    if (start === null || end === null) return null;
    return { before: field.value.slice(0, start), after: field.value.slice(end) };
  }
  const selection = field.ownerDocument.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!field.contains(range.startContainer) || !field.contains(range.endContainer)) return null;
  const lead = field.ownerDocument.createRange();
  lead.selectNodeContents(field);
  lead.setEnd(range.startContainer, range.startOffset);
  const tail = field.ownerDocument.createRange();
  tail.selectNodeContents(field);
  tail.setStart(range.endContainer, range.endOffset);
  return { before: lead.toString(), after: tail.toString() };
}

function tipNode(): HTMLElement {
  if (tip && tip.isConnected) return tip;
  tip = document.createElement("div");
  tip.className = "tooltip field-tip";
  // Polite: a screen reader hears why the key did nothing (the silence GOV.UK found in number boxes).
  tip.setAttribute("role", "status");
  tip.setAttribute("aria-live", "polite");
  tip.hidden = true;
  document.body.append(tip);
  return tip;
}

/** The showing tip outlives its field losing the keyboard (sayAtField). */
let tipStays = false;

export function hideFieldTip(): void {
  window.clearTimeout(tipTimer);
  tipTimer = undefined;
  tipFor = null;
  tipStays = false;
  if (tip) tip.hidden = true;
}

function say(field: HTMLElement, words: string, ms = TIP_MS, reason = false): void {
  if (!words) return;
  tipStays = false;
  const node = tipNode();
  // A reason may run to two lines; a screen reader hears it from the field's own note, not twice.
  node.classList.toggle("is-reason", reason);
  node.toggleAttribute("aria-hidden", reason);
  const anchor = field.closest<HTMLElement>(".pp-input, .p-field, .arg-pill, .cp-field, .menu-field") ?? field;
  // The same tip for the same field stays put: a held key does not make it blink.
  if (tipFor !== field || node.hidden || node.textContent !== words) {
    node.textContent = words;
    node.hidden = false;
    void placeFloating(node, anchor, { placement: "bottom-start", gap: 4, margin: 4 });
  }
  tipFor = field;
  window.clearTimeout(tipTimer);
  tipTimer = window.setTimeout(hideFieldTip, ms);
}

/** Put text in at the caret with the browser's own insert, so its undo stack keeps the step. */
function insert(field: Field, text: string): void {
  inserting = true;
  try {
    const done = field.ownerDocument.execCommand("insertText", false, text);
    if (!done && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
      field.setRangeText(text, field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length, "end");
      field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
    }
  } finally {
    inserting = false;
  }
}

function onBeforeInput(event: InputEvent): void {
  if (inserting || event.isComposing || !event.inputType.startsWith("insert")) return;
  if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph") return;
  const hit = fieldOf(event.target);
  if (!hit) return;
  const data = event.data ?? event.dataTransfer?.getData("text/plain") ?? null;
  if (data === null || data === "") return;
  const around = sides(hit.field);
  if (!around) return;
  const multiline = !(hit.field instanceof HTMLInputElement);
  const result = offer(hit.kind, around.before, data, around.after, multiline);
  // A good key leaves a showing tip to run out its time: hiding it at once made it blink through "1a2b".
  if (result.insert === data && !result.refused) return;
  event.preventDefault();
  if (result.insert !== null && result.insert !== "") insert(hit.field, result.insert);
  if (result.refused) say(hit.field, refusalWords(hit.kind));
  // A schedule cell opened by this very key hears that nothing went in (schedule-grid.ts).
  if (result.insert === null) hit.field.dispatchEvent(new CustomEvent(REFUSED_KEY, { bubbles: true }));
}

/** A number as short as it can be written: 0.1 + 0.2 steps to 0.3, not 0.30000000000000004. */
function trim(value: number, step: number): string {
  const places = Math.min(6, (String(step).split(".")[1] ?? "").length);
  return String(Number(value.toFixed(places)));
}

/**
 * Up and Down step a number field that names a `data-step`, as the browser's
 * own number box did. The value stays inside `data-min` and `data-max`.
 */
function step(field: HTMLInputElement, direction: 1 | -1): boolean {
  const size = Number(field.dataset.step);
  if (!(size > 0) || field.readOnly || field.disabled) return false;
  const now = field.value.trim() === "" ? Number.NaN : Number(field.value);
  const min = field.dataset.min === undefined ? -Infinity : Number(field.dataset.min);
  const max = field.dataset.max === undefined ? Infinity : Number(field.dataset.max);
  const from = Number.isFinite(now) ? now : Number.isFinite(min) ? min - (direction === 1 ? size : 0) : 0;
  const next = Math.min(max, Math.max(min, from + direction * size));
  const text = trim(next, size);
  if (text === field.value) return true;
  field.select();
  insert(field, text);
  field.select();
  field.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

/** Tidy a self-formatting kind (money, phone, date) as the field is left or committed. */
function settle(target: EventTarget | null): void {
  const hit = fieldOf(target);
  if (!hit) return;
  if (hit.field instanceof HTMLInputElement || hit.field instanceof HTMLTextAreaElement) {
    const shown = atRest(hit.kind, hit.field.value);
    if (shown !== null && shown !== hit.field.value) hit.field.value = shown;
    return;
  }
  const text = hit.field.textContent ?? "";
  const shown = atRest(hit.kind, text);
  if (shown === null || shown === text) return;
  hit.field.textContent = shown;
  // A typeable strip field writes on `input` (title-block-fields.ts), so the tidy value is the one kept.
  hit.field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText", data: shown }));
}

/** How long a refused value's reason and red ring stay. */
export const REASON_MS = 5000;

/**
 * A reason cut to what a tip can hold: its first sentence, and the long floor
 * rules as one short line. The whole reason stays in the field's own note
 * for a screen reader.
 */
export function shortReason(why: string): string {
  const text = why.trim();
  if (text.startsWith(FLOOR_HINT)) return FLOOR_SHORT;
  if (/^Type a floor from 1 to 200/.test(text)) return "Type a floor from 1 to 200, or P1, M1 or R";
  const first = /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;
  return first.replace(/\.$/, "");
}

/**
 * The tip under a field (or a button) for a value its own check refused on
 * Enter or Tab: the same chip a refused key shows, so every refusal reads
 * alike, and floating, so no row under the field moves (the note that used
 * to sit under the row pushed the rows below it down, seven lines for a floor).
 */
export function sayAtField(field: HTMLElement, words: string, clearOf?: () => Element | null): void {
  say(field, shortReason(words), REASON_MS, true);
  if (clearOf) void keepClear(field, clearOf);
  // The reason leaves with the first key of the fix.
  field.addEventListener("input", () => tipFor === field && hideFieldTip(), { once: true });
  // A value refused as the field is left (Tab, a click away) is said after the leaving: the tip runs out its time.
  tipStays = true;
}

/** The widest gap at which a tip still points at its field. */
const NEAR_PX = 24;

/** How far the field sits inside the edge of `other` that faces the tip. */
function pastEdge(field: HTMLElement, other: Element | null, placement: "bottom-start" | "top-start" | "left-start" | "right-start"): number {
  if (!other) return 0;
  const at = field.getBoundingClientRect();
  const box = other.getBoundingClientRect();
  if (placement === "bottom-start") return box.bottom - at.bottom;
  if (placement === "top-start") return at.top - box.top;
  return placement === "left-start" ? at.left - box.left : box.right - at.right;
}

/**
 * A window grows as it opens (--motion-dialog): measured on the way, its edge is a few px short of where it
 * ends, and the tip put beside it was covered at the end (KAL-1016). Half a second at most.
 */
async function settled(opened: Element | null): Promise<void> {
  const moving = opened?.getAnimations?.() ?? [];
  if (!moving.length) return;
  const limit = new Promise<void>((resolve) => window.setTimeout(resolve, 500));
  await Promise.race([Promise.allSettled(moving.map((animation) => animation.finished)), limit]);
}

/**
 * A tip that comes with something it opened (a menu, a window, a panel) must
 * not cover it. Under the field is tried first, as every tip sits; then
 * above, left and right of it. With no clear side the tip goes: what opened
 * says more than the tip does.
 */
async function keepClear(field: HTMLElement, clearOf: () => Element | null): Promise<void> {
  const node = tipNode();
  const covers = (): boolean => {
    const other = clearOf();
    if (!other || node.hidden) return false;
    const a = node.getBoundingClientRect();
    const b = other.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  };
  await settled(clearOf());
  for (const placement of ["bottom-start", "top-start", "left-start", "right-start"] as const) {
    if (tipFor !== field || node.hidden) return;
    await placeFloating(node, field, { placement, gap: 4, margin: 4 });
    if (!covers()) return;
    // A cell just inside the edge of what opened: a slightly wider gap puts the tip past that edge.
    const past = pastEdge(field, clearOf(), placement);
    if (past <= 4 || past > NEAR_PX) continue;
    await placeFloating(node, field, { placement, gap: past, margin: 4 });
    if (!covers()) return;
  }
  if (tipFor === field) hideFieldTip();
}

/**
 * Text a field's own paste code is about to put in (the title block inserts
 * its paste itself, which the browser does not announce): cut down to what
 * the field's kind holds, with the tip when some of it is dropped. Null:
 * nothing goes in.
 */
export function guardedPaste(field: HTMLElement, data: string): string | null {
  const hit = fieldOf(field);
  const around = hit ? sides(hit.field) : null;
  if (!hit || !around) return data;
  const result = offer(hit.kind, around.before, data, around.after, !(hit.field instanceof HTMLInputElement));
  if (result.refused) say(hit.field, refusalWords(hit.kind));
  return result.insert;
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Enter") {
    settle(event.target);
    return;
  }
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const hit = fieldOf(event.target);
  if (!hit || !(hit.field instanceof HTMLInputElement) || hit.field.dataset.step === undefined) return;
  if (!fits(hit.kind, hit.field.value)) return;
  if (step(hit.field, event.key === "ArrowUp" ? 1 : -1)) event.preventDefault();
}

function onFocusIn(event: FocusEvent): void {
  const hit = fieldOf(event.target);
  if (!hit || hit.kind !== "money" || !(hit.field instanceof HTMLInputElement)) return;
  // Excel shows the bare number in the cell you edit and the dollars once you leave.
  const raw = rawMoney(hit.field.value);
  if (raw !== hit.field.value) {
    hit.field.value = raw;
    hit.field.select();
  }
}

function onFocusOut(event: FocusEvent): void {
  if (tipFor && event.target === tipFor && !tipStays) hideFieldTip();
  settle(event.target);
}

let bound = false;

/** Bind once, before the fields' own listeners, so a commit reads the settled value. */
export function bindFieldGuard(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("beforeinput", onBeforeInput, true);
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("focusout", onFocusOut, true);
  document.addEventListener("change", (event) => settle(event.target), true);
}
