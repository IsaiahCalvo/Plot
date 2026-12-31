import type { FieldKind } from "../shell/field-kinds.ts";
import { FIT_SPECS, fittedFontCss, type FitField } from "../document/title-block-fit.ts";
import { cameraApi, deskFocus, saveState, statusFacts } from "../shell/contracts.ts";
import { PX_PER_IN } from "./camera.ts";
import { STRIP_FIELD_ORDER, fieldSpec, parseRevisionFieldName } from "./title-block-layout.ts";
import { liveCardCamera } from "./title-block-expand-gestures.ts";
import { JOB_NUMBER, dropEmptyJobLine, ensureJobLine, markJobLine } from "./title-block-job-line.ts";
import { jobNumberProblem } from "../document/title-block-fit.ts";
import { matchesShortcut, windowKey } from "../shell/keymap.ts";
import { untilHeActs } from "../shell/keep-keys.ts";
import { guardedPaste, sayAtField } from "../shell/field-guard.ts";
import { explainComputedCell, forRecordWords } from "./title-block-computed.ts";

/**
 * Title block editing, §6 of `docs/ui/design-spec-v2.md`, with zero visual
 * shift. Entering the mode adds `contenteditable` to the text that is already
 * painted and adds nothing else. No element is created, hidden, re-parented or
 * re-styled, so every field keeps its own font, box, alignment and rotation
 * because it is the same element it was a moment ago.
 *
 * One delegated controller on `document` handles every field in the strip. It
 * lives here rather than in `bindDesk` because `src/sheet/desk.ts` is W2's file
 * and `src/main.ts` is the integrator's; see `docs/ui/integration-requests/w4.md`
 * for the two callbacks that would let this shrink.
 */

/** Every editable strip: the Sheet's, and the big copy Expand lifts (title-block-expand.ts). */
const STRIP_SELECTOR = ".title-strip.is-editing";
/** The Sheet's own strip, the one on the paper. */
const SHEET_STRIP = ".title-strip.is-editing:not(.tb-float-strip)";

let installed = false;
let syncing = false;
/** The field and character the double-click that entered the mode landed on. */
let entryField: { name: string; caret: number | null } | null = null;
/** True from a refused letter in the job number until some are deleted (onFieldInput). */
let jobLineFull = false;
const JOB_LINE_FULL = "Too long to print on one line. Shorten the job number.";
/** When a click on the For Record stamp last turned it, so the double-click that click began does not turn it back. */
let flagPressedAt = -Infinity;
/** The strip takes the caret once per visit to the mode, on the way in; later repaints leave the caret where it is. */
let caretTaken = false;

/** `over` is how far the ink falls past the box; §6.5 counts it in whole lines. */
export function overflowLineCount(input: { over: number; lineHeight: number }): number {
  if (!(input.over > 0.5) || !(input.lineHeight > 0)) {
    return 0;
  }
  return Math.ceil(input.over / input.lineHeight);
}

/** §6.5's exact sentence for W1's status strip. It states a fact and warns. */
export function overflowSentence(label: string, lines: number): string {
  return `${label} is ${lines} line${lines === 1 ? "" : "s"} over its box and gets cut off when issued.`;
}

/** §6.4 — paste is plain text, and a single-line field takes it as one line. */
export function collapseToSingleLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * The listeners go on at import, not at first render: the double-click that
 * enters the mode happens one render *before* the strip is editable, and its
 * landing field is the only record of where he wanted the caret. Every handler
 * checks for the strip first, so an early install costs nothing.
 */
function install(): void {
  if (typeof document === "undefined" || installed) {
    return;
  }
  installed = true;
  deskFocus.onChange((focus) => {
    if (focus !== "titleBlock") caretTaken = false;
  });
  // Take over editing, or another tab taking it, while the title block is open.
  let read = saveState.get() === "readonly";
  saveState.onChange((state) => {
    if (read === (state === "readonly")) return;
    read = !read;
    document.querySelectorAll<HTMLElement>(STRIP_SELECTOR).forEach(armFields);
  });
  document.addEventListener("dblclick", onDblclick, true);
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("pointercancel", onPointerCancel, true);
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("input", onFieldInput, true);
  document.addEventListener("change", onCommitChange, true);
  document.addEventListener("paste", onPaste, true);
}

install();

/**
 * Called by `titleBlockEditFields`, which the desk renders only while the mode
 * is on. The activation runs in a microtask so the strip is in the document by
 * the time it looks for it.
 */
export function ensureTitleBlockEditing(): void {
  install();
  if (typeof document !== "undefined") {
    queueMicrotask(activate);
  }
}

/**
 * `desk.ts` renders the commit bridge inside the strip, and its own file is not
 * W4's to change. An extra painted box inside the strip is enough to make Chrome
 * re-rasterize everything in it: measured at Fit sheet, one 1px transparent input
 * in there moved 3,515 pixels, while the same input on the paper moved none. So
 * the bridge is lifted one level out on the way in. The listeners `bindDesk`
 * attached are on the input nodes themselves and survive the move, and the
 * selectors on this side look the bridge up by class, not by where it sits.
 * `docs/ui/integration-requests/w4.md` asks for it to be rendered there instead.
 */
function liftCommitBridge(root: HTMLElement): void {
  const bridge = root.querySelector<HTMLElement>(":scope > .title-edit");
  const outside = root.parentElement;
  if (bridge && outside) {
    outside.append(bridge);
  }
}

function stripElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>(SHEET_STRIP);
}

/** The same field in every editable strip, the Sheet's and the expanded copy, but `except`. */
function twins(name: string, except?: Element): HTMLElement[] {
  const all = document.querySelectorAll<HTMLElement>(`${STRIP_SELECTOR} [data-field="${CSS.escape(name)}"]`);
  return [...all].filter((el) => el !== except);
}

/** Write a field's words into every strip but the one he types in, and fit each. */
function mirror(name: string, text: string, except?: Element): void {
  for (const twin of twins(name, except)) {
    if (fieldText(twin) !== text) twin.textContent = text;
    if (name === JOB_NUMBER) markJobLine(twin, text);
    refit(twin);
  }
}

/** DOM order is the printed reading order §6.3 asks for. The test asserts it. */
function fieldsOf(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("[data-field]")];
}

function specOf(el: HTMLElement) {
  return fieldSpec(el.dataset.field ?? "");
}

/** The `[data-field]` the event happened in, but only while the mode is on. */
function editingField(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const field = target.closest<HTMLElement>("[data-field]");
  return field?.closest(STRIP_SELECTOR) ? field : null;
}

/**
 * §6.2, the whole mechanism: two attributes on the element that already holds
 * the text. Read-only computed values become focusable but stay uneditable so
 * he can Tab through them without breaking one (§6.3).
 */
function activate(): void {
  const root = stripElement();
  if (!root) {
    return;
  }
  liftCommitBridge(root);
  armFields(root);
  // Critique 6, finding 1: every commit from the right panel repaints the strip.
  // Taking the caret then threw Tab out of the panel and onto the paper, where
  // the next words replaced another field. The strip only takes the caret when
  // he is not already typing somewhere else.
  // Bughunt 10: Enter in the panel's Title blurs it, the save repaints, and the strip took the caret again:
  // the next letters he typed went into Systems Description. Only the way in takes it now.
  if (!caretTaken && !root.contains(document.activeElement) && !typingElsewhere(root)) {
    focusEntryField(root);
  }
  caretTaken = true;
  reportOverflow(root);
}

/** What a strip field may hold (field-kinds.ts): a revision's date and number, the phone, or words. */
function titleFieldKind(name: string): FieldKind {
  const revision = parseRevisionFieldName(name);
  if (revision) return revision.column === "date" ? "date" : revision.column === "number" ? "code" : "text";
  // One line: a job number never wraps.
  if (name === JOB_NUMBER) return "name";
  return name === "companyPhone" ? "phone" : "text";
}

/** Make a strip's painted words typeable: the Sheet's, or the copy Expand lifts (title-block-expand.ts). */
export function armFields(root: HTMLElement): void {
  // A job this tab only reads takes no letters: they stayed on the paper though nothing kept them.
  const typeable = saveState.get() !== "readonly";
  // A job with no number gets the line to type a first one in (title-block-job-line.ts).
  const job = typeable ? ensureJobLine(root) : null;
  if (job) markJobLine(job);
  for (const el of fieldsOf(root)) {
    el.setAttribute("tabindex", specOf(el)?.kind === "text" ? "0" : "-1");
    el.setAttribute("spellcheck", "false");
    if (specOf(el)?.kind === "text") {
      if (typeable) el.setAttribute("contenteditable", "plaintext-only");
      else el.removeAttribute("contenteditable");
      el.dataset.kind = titleFieldKind(el.dataset.field ?? "");
    }
  }
}

/** Leaving the mode in place (desk.ts `modeSwitch`): the words go back to plain paint. */
export function disarmFields(root: HTMLElement): void {
  dropEmptyJobLine(root);
  jobLineFull = false;
  for (const el of fieldsOf(root)) {
    el.removeAttribute("tabindex");
    el.removeAttribute("spellcheck");
    el.removeAttribute("contenteditable");
  }
}

/** True while a text field outside the strip (the right panel's list) has the caret. */
export function typingElsewhere(root: HTMLElement, active: Element | null = document.activeElement): boolean {
  if (!(active instanceof HTMLElement) || root.contains(active)) {
    return false;
  }
  // The panel's revision rows are buttons; an undo there must not throw the caret onto the paper.
  return active.matches("input:not([type=button]):not([type=checkbox]):not([type=radio]), textarea, select") || active.isContentEditable || active.closest("[data-rev-section]") !== null;
}

/**
 * TB-11: version 1 entered the mode with a DIV focused and no caret anywhere.
 * The field nearest the double-click takes a collapsed caret at the point he
 * clicked. Collapsed, not selected: a selection highlight would paint over a
 * text run, and §6.6 counts any changed pixel inside a text run as a failure.
 */
function focusEntryField(root: HTMLElement): void {
  const fields = fieldsOf(root);
  const entry = entryField;
  entryField = null;
  const wanted = entry ? fields.find((el) => el.dataset.field === entry.name) : undefined;
  const target = wanted ?? fields.find((el) => specOf(el)?.kind === "text");
  if (!target) {
    return;
  }
  target.focus({ preventScroll: true });
  placeCaret(target, wanted ? (entry?.caret ?? null) : null);
  if (!wanted) return;
  // A double-click on a cell that cannot be typed still answers: where its value comes from, or how to stamp.
  if (explainComputedCell(wanted)) return;
  if (specOf(wanted)?.kind === "flag") sayAtField(wanted.closest<HTMLElement>(".rev-head") ?? wanted, forRecordWords(fieldText(wanted).trim() !== ""));
}

type CaretHost = {
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
};

/**
 * The character the double-click landed on, counted from the start of the
 * field's text. Read here, against the laid-out strip he actually clicked,
 * rather than after the re-render: the desk applies its zoom and scroll in a
 * later animation frame, so viewport coordinates do not survive the round trip.
 */
function caretIndexAt(el: HTMLElement, x: number, y: number): number | null {
  const host = document as unknown as CaretHost;
  const hit = host.caretRangeFromPoint?.(x, y) ?? null;
  const node = hit?.startContainer ?? host.caretPositionFromPoint?.(x, y)?.offsetNode ?? null;
  const offset = hit ? hit.startOffset : (host.caretPositionFromPoint?.(x, y)?.offset ?? 0);
  if (!node || !el.contains(node)) {
    return null;
  }
  const span = document.createRange();
  span.selectNodeContents(el);
  span.setEnd(node, offset);
  return span.toString().length;
}

/** A collapsed caret, never a selection: a highlight would repaint a text run. */
export function placeCaret(el: HTMLElement, caret: number | null): void {
  const selection = window.getSelection();
  if (!selection || !el.isContentEditable) {
    return;
  }
  const range = document.createRange();
  const text = el.firstChild;
  if (caret !== null && text instanceof Text) {
    range.setStart(text, Math.min(caret, text.length));
    range.collapse(true);
  } else {
    range.selectNodeContents(el);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
}

/**
 * §6.3's exits. `state.focus` lives in `src/main.ts`, which W4 does not edit, and
 * its only public door is the `Escape` handler on `window`. So every other exit
 * route knocks on that same door. `docs/ui/integration-requests/w4.md` asks the
 * integrator for a `deskFocusApi` slot so this becomes a plain call.
 */
export function leaveTitleBlockMode(): void {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  statusFacts.set({ ...statusFacts.get(), warning: null });
  deskFocus.set("sheet");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
}

function onKeyDown(event: KeyboardEvent): void {
  const el = editingField(event.target);
  if (!el) {
    return;
  }
  // Escape is the one key that must travel: `main.ts` listens for it on window.
  if (event.key === "Escape") {
    return;
  }
  const spec = specOf(el);
  if (event.key === "Tab") {
    event.preventDefault();
    event.stopPropagation();
    stepField(el, event.shiftKey ? -1 : 1);
    return;
  }
  if (spec?.kind === "flag" && (event.key === " " || event.key === "Enter")) {
    event.preventDefault();
    event.stopPropagation();
    toggleForRecord();
    return;
  }
  if (event.key === "Enter" && !spec?.wraps) {
    event.preventDefault();
    event.stopPropagation();
    leaveTitleBlockMode();
    return;
  }
  // The zoom keys, Save, Print and Search are the window's, from here too.
  if (windowKey(event)) {
    if (matchesShortcut(event, "save")) keepCaretThroughSave(el);
    return;
  }
  // Tool letters, Space-pan and the desk's own Ctrl+Z are not for a field.
  event.stopPropagation();
}

/** Ctrl+S repaints the strip he types in: the caret goes back where it was, so his next letter lands there. */
function keepCaretThroughSave(el: HTMLElement): void {
  const root = el.closest<HTMLElement>(STRIP_SELECTOR);
  const selection = window.getSelection();
  if (!root || !selection?.rangeCount) return;
  const before = selection.getRangeAt(0).cloneRange();
  before.setStart(el, 0);
  const caret = before.toString().length;
  const where = `${root.closest(".tb-expand") ? ".tb-expand " : ""}[data-field="${CSS.escape(el.dataset.field ?? "")}"]`;
  const token = untilHeActs();
  const watch = (frames: number): void => {
    if (!token.on || frames === 0) return;
    const active = document.activeElement;
    if (!active || active === document.body || active.matches("[data-desk]")) {
      const field = [...document.querySelectorAll<HTMLElement>(where)].find((each) => each.isContentEditable);
      field?.focus({ preventScroll: true });
      if (field) placeCaret(field, caret);
    }
    requestAnimationFrame(() => watch(frames - 1));
  };
  requestAnimationFrame(() => watch(90));
}

function stepField(from: HTMLElement, direction: 1 | -1): void {
  const root = from.closest<HTMLElement>(STRIP_SELECTOR);
  if (!root) {
    return;
  }
  // Tab stops only where he types: Sheet in Set, Drawing Number, Size, Scale
  // and For Record are computed, as an AutoCAD attribute editor skips constants.
  const all = fieldsOf(root).filter((el) => el === from || specOf(el)?.kind === "text");
  const index = all.indexOf(from);
  const next = all[(index + direction + all.length) % all.length];
  if (!next) {
    return;
  }
  next.focus({ preventScroll: true });
  // Critique 4, finding 8: Tab into a filled field selects its words, as in
  // every form and in Excel, so typing replaces them. A click keeps a caret.
  selectContents(next);
  reveal(next);
}

function selectContents(el: HTMLElement): void {
  const selection = window.getSelection();
  if (!selection || !el.isContentEditable) {
    return;
  }
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);
}

function onPointerDown(event: PointerEvent): void {
  const root = stripElement();
  if (!root || !(event.target instanceof Element)) {
    return;
  }
  if (root.contains(event.target)) {
    // A click inside the strip moves the caret. It must not start the desk's
    // touch pan, which would swallow the tap on a phone.
    event.stopPropagation();
    // Turned 90 degrees, a field is 9 px across at Fit sheet (feel audit 19).
    // A press that just misses one lands in the nearest field within reach,
    // the way a hit pad works for a grip. Nothing on the strip moves.
    if (!event.target.closest("[data-field]")) {
      const near = nearestField(root, event.clientX, event.clientY, event.pointerType === "touch" ? 16 : 8);
      if (near && specOf(near)?.kind !== "flag") {
        event.preventDefault();
        near.focus({ preventScroll: true });
        placeCaret(near, null);
      }
    }
    return;
  }
  // §6.3 — a click on the paper or desk leaves. The chrome, the dialogs and the
  // scrollbars do not. It is a click, as Survey ends an edit on a click on empty
  // space: a press that travels (a pan, a pinch) is not a leave, and a drag that
  // started inside the strip never gets here.
  if (!event.target.closest(".desk") || event.target.closest("[data-scroll-rails], .scroll-thumb")) {
    return;
  }
  if (event.button !== 0) {
    return;
  }
  // A finger may be starting a pan, so let the desk see it; a mouse press is
  // only ever the leave.
  if (event.pointerType !== "touch" && !event.target.closest(".desk.space-pan, [data-desk].space-pan")) {
    event.stopPropagation();
  }
  leavePress = { id: event.pointerId, x: event.clientX, y: event.clientY };
}

let leavePress: { id: number; x: number; y: number } | null = null;

/** The editable field whose painted box is nearest a screen point, within `reach` px. */
function nearestField(root: HTMLElement, x: number, y: number, reach: number): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestGap = reach;
  for (const field of fieldsOf(root)) {
    if (!field.isContentEditable) continue;
    const box = field.getBoundingClientRect();
    const gap = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
    if (gap <= bestGap) {
      best = field;
      bestGap = gap;
    }
  }
  return best;
}

/** Survey's click-versus-drag slop, in screen pixels. */
const LEAVE_SLOP_PX = 5;

function onPointerUp(event: PointerEvent): void {
  const press = leavePress;
  if (!press || press.id !== event.pointerId) {
    return;
  }
  leavePress = null;
  if (!stripElement() || Math.hypot(event.clientX - press.x, event.clientY - press.y) > LEAVE_SLOP_PX) {
    return;
  }
  leaveTitleBlockMode();
}

function onPointerCancel(): void {
  leavePress = null;
}

function onDblclick(event: MouseEvent): void {
  if (!(event.target instanceof Element)) {
    return;
  }
  if (event.target.closest("[data-title-block], .tb-float-strip")) {
    // The For Record stamp is no size at all while it is off: its cell, the Revision head, stands for it.
    const field = event.target.closest("[data-field]") ?? event.target.closest(".rev-head")?.querySelector('[data-field="forRecord"]') ?? null;
    if (field instanceof HTMLElement && field.closest(STRIP_SELECTOR)) {
      // Already in the mode. A computed cell says where it comes from; the stamp's cell turns it on or off,
      // unless the double-click's first click on the stamp itself just did (onClick).
      if (!explainComputedCell(field) && specOf(field)?.kind === "flag" && performance.now() - flagPressedAt > 500) toggleForRecord();
      return;
    }
    entryField =
      field instanceof HTMLElement && field.dataset.field
        ? { name: field.dataset.field, caret: caretIndexAt(field, event.clientX, event.clientY) }
        : null;
    return;
  }
  // TB-1: version 1 reported `stillEditing: true` both before and after this.
  if (!stripElement() || !event.target.closest(".desk")) {
    return;
  }
  // §6.3 gives the Viewport one gesture: the same double-click leaves the title
  // block and enters Viewport mode. So that one is left to carry on to the desk's
  // own handler; every other spot on the desk stops here.
  if (!event.target.closest("[data-viewport]")) {
    event.stopPropagation();
  }
  leaveTitleBlockMode();
}

function onClick(event: MouseEvent): void {
  const el = editingField(event.target);
  if (el && specOf(el)?.kind === "flag") {
    event.stopPropagation();
    // The second click of a double-click is not a second press: the two used to cancel out.
    if (event.detail % 2 === 0) return;
    flagPressedAt = performance.now();
    toggleForRecord();
  }
}

function toggleForRecord(): void {
  document.querySelector<HTMLButtonElement>(".title-edit [data-tb-for-record]")?.click();
}

/** What the field says now. `innerText` so a line break in a wrapping field survives. */
function fieldText(el: HTMLElement): string {
  return el.innerText.replaceAll("\u00a0", " ").replace(/\n$/, "");
}

function commitInput(name: string): HTMLInputElement | null {
  const revision = parseRevisionFieldName(name);
  const selector = revision
    ? `input[data-tb-rev-row="${revision.row}"][data-tb-rev-col="${revision.column}"]`
    : `input[data-tb-field="${name}"]`;
  return document.querySelector<HTMLInputElement>(`.title-edit ${selector}`);
}

function paintedField(input: HTMLInputElement): HTMLElement | null {
  const name =
    input.dataset.tbField ??
    (input.dataset.tbRevRow === undefined
      ? null
      : `revision-${input.dataset.tbRevRow}-${input.dataset.tbRevCol ?? ""}`);
  return name ? document.querySelector<HTMLElement>(`${SHEET_STRIP} [data-field="${name}"]`) : null;
}

/** Typing on the paper. The commit input carries it to `bindDesk`, and on to the model. */
function onFieldInput(event: Event): void {
  const el = editingField(event.target);
  if (!el || syncing) {
    return;
  }
  const input = commitInput(el.dataset.field ?? "");
  if (input && el.dataset.field === JOB_NUMBER) {
    // A number too long for its one line is refused: the old one goes back, and a tip says why.
    const next = fieldText(el);
    // Once a letter is refused the line is full: a narrow letter after a wide one would still fit, and
    // "JOB-NUMBER" came out "JOB-NU-". Nothing more goes in until he deletes some.
    if (next.length < input.value.length) jobLineFull = false;
    const problem = jobNumberProblem(next) ?? (jobLineFull && next.length > input.value.length ? JOB_LINE_FULL : null);
    if (problem) {
      jobLineFull = true;
      el.textContent = input.value;
      placeCaret(el, null);
      markJobLine(el);
      sayAtField(el, problem);
      // The tip leaves with the next key that goes in, not with this one that did not.
      event.stopImmediatePropagation();
      return;
    }
    markJobLine(el);
  }
  if (input) {
    syncing = true;
    input.value = fieldText(el);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    syncing = false;
  }
  // Typed in the expanded copy, it shows on the Sheet at once, and the other way round.
  mirror(el.dataset.field ?? "", fieldText(el), el);
  fillRevisionRow(el);
  refit(el);
  reportOverflow(stripElement());
}

/** Shrink to fit as he types, the size the PDF will print (critique 4, finding 3). */
function refit(el: HTMLElement): void {
  const name = el.dataset.field ?? "";
  if (!(name in FIT_SPECS)) {
    return;
  }
  el.style.fontSize = fittedFontCss(name as FitField, fieldText(el)).replace("font-size:", "");
}

/** Write one field on the paper and carry it to the model, as typing would. */
function writeField(name: string, text: string): void {
  const input = commitInput(name);
  if (twins(name).length === 0 || !input) {
    return;
  }
  syncing = true;
  mirror(name, text);
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  syncing = false;
}

function cellText(row: number, column: string): string {
  const el = document.querySelector<HTMLElement>(`${SHEET_STRIP} [data-field="revision-${row}-${column}"]`);
  return el ? fieldText(el).trim() : "";
}

/** 09/28/26: the date as the revision rows are written by hand. */
export function revisionDate(now: Date): string {
  const two = (n: number): string => String(n).padStart(2, "0");
  return `${two(now.getMonth() + 1)}/${two(now.getDate())}/${two(now.getFullYear() % 100)}`;
}

/**
 * The first keystroke in an empty revision row fills the rest of it: the next
 * number, today's date and the last initials used, the way Bluebeam's
 * revision stamp dates itself. Tabbing through an empty row writes nothing.
 */
function fillRevisionRow(el: HTMLElement): void {
  const at = parseRevisionFieldName(el.dataset.field ?? "");
  if (!at || fieldText(el).trim() === "") {
    return;
  }
  const others = ["number", "date", "description", "by"].filter((column) => column !== at.column);
  if (others.some((column) => cellText(at.row, column) !== "")) {
    return;
  }
  let lastNumber: number | null = null;
  let lastBy = "";
  for (let row = at.row - 1; row >= 0; row -= 1) {
    const n = Number.parseInt(cellText(row, "number"), 10);
    if (lastNumber === null && Number.isFinite(n)) lastNumber = n;
    if (!lastBy) lastBy = cellText(row, "by");
  }
  if (at.column !== "number") writeField(`revision-${at.row}-number`, String(lastNumber === null ? 0 : lastNumber + 1));
  if (at.column !== "date") writeField(`revision-${at.row}-date`, revisionDate(new Date()));
  if (at.column !== "by" && lastBy) writeField(`revision-${at.row}-by`, lastBy);
}

/** The other direction: anything that writes a commit input paints the strip. */
function onCommitChange(event: Event): void {
  const input = event.target;
  if (syncing || !(input instanceof HTMLInputElement) || !input.classList.contains("tb-commit")) {
    return;
  }
  const painted = paintedField(input);
  if (!painted) {
    return;
  }
  syncing = true;
  mirror(painted.dataset.field ?? "", input.value);
  syncing = false;
  reportOverflow(stripElement());
}

function onPaste(event: ClipboardEvent): void {
  const el = editingField(event.target);
  const spec = el ? specOf(el) : null;
  if (!el || spec?.kind !== "text") {
    return;
  }
  const text = event.clipboardData?.getData("text/plain") ?? "";
  event.preventDefault();
  event.stopPropagation();
  // The field's kind has its say first: a pasted "Nov 9" does not land in a date.
  const kept = guardedPaste(el, spec.wraps ? text.replaceAll("\r\n", "\n") : collapseToSingleLine(text));
  if (kept) document.execCommand("insertText", false, kept);
}

/**
 * §6.5 — the box does not grow and the type does not shrink, so overflowing text
 * stays visible and the status strip says how much of it will not print.
 */
function reportOverflow(root: HTMLElement | null): void {
  if (!root) {
    return;
  }
  const warnings: string[] = [];
  for (const el of fieldsOf(root)) {
    const spec = specOf(el);
    // The job number is refused before it can run over (jobNumberProblem).
    if (el.dataset.field === JOB_NUMBER) continue;
    const lines = overflowLineCount(measureOverflow(el));
    if (spec && lines > 0) {
      warnings.push(overflowSentence(spec.label, lines));
    }
  }
  statusFacts.set({ ...statusFacts.get(), warning: warnings[0] ?? null });
}

/** Layout pixels from the page top, before any transform: the strip is turned 90°. */
function layoutTop(el: HTMLElement): number {
  let top = 0;
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  return top;
}

/**
 * Measured in the strip's own layout, not on screen. The strip is rotated, so
 * screen boxes swap height for width; that is how a revision `#` of `0` read
 * as 20 lines over while Systems Description spilled into Drawing Size
 * unflagged (workflow audit 11).
 */
function measureOverflow(el: HTMLElement): { over: number; lineHeight: number } {
  const style = getComputedStyle(el);
  const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.2 || 0;
  if (fieldText(el).trim() === "" || lineHeight <= 0) {
    return { over: 0, lineHeight };
  }
  // A revision cell is one line tall; the table grows a row instead of clipping it.
  if (el.tagName === "TD") {
    const pad = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
    const lines = Math.round((el.scrollHeight - pad) / lineHeight);
    return { over: Math.max(0, lines - 1) * lineHeight, lineHeight };
  }
  const cell = el.parentElement;
  if (!cell || cell.clientHeight === 0) {
    return { over: 0, lineHeight };
  }
  const slop = 2;
  const bottom = layoutTop(el) + el.scrollHeight;
  const limit = layoutTop(cell) + cell.clientHeight;
  return { over: Math.max(0, bottom - limit - slop), lineHeight };
}

/**
 * §6.2 — the desk scrolls only when he Tabs to a field that is off screen, and
 * then by the minimum amount. W2 owns the scrolling; this only asks.
 */
function reveal(el: HTMLElement): void {
  // The expanded copy has its own camera, not the desk's.
  if (el.closest(".tb-float-strip")) {
    liveCardCamera()?.reveal(el);
    return;
  }
  const api = cameraApi.peek();
  const paper = el.closest<HTMLElement>(".paper");
  const desk = el.closest<HTMLElement>(".desk");
  if (!api || !paper || !desk) {
    return;
  }
  const zoom = Number.parseFloat(getComputedStyle(desk).getPropertyValue("--desk-zoom")) || 1;
  const scale = PX_PER_IN * zoom;
  const box = el.getBoundingClientRect();
  const origin = paper.getBoundingClientRect();
  api.reveal({
    xIn: (box.left - origin.left) / scale,
    yIn: (box.top - origin.top) / scale,
    wIn: box.width / scale,
    hIn: box.height / scale,
  });
}

/** Exported for `test/title-block.test.ts`; the tab order is this list. */
export const TAB_ORDER = STRIP_FIELD_ORDER;
