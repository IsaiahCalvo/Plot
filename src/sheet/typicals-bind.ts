import { REASON_MS, sayAtField } from "../shell/field-guard.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { parseCableText } from "../document/device-links.ts";
import type { Typical, TypicalPart } from "../document/typicals.ts";
import type { PartKind } from "../document/typical-gen/types.ts";
import { setHeightDone } from "../document/mounting-heights-actions.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { repaintApp, saveState } from "../shell/contracts.ts";
import { openLeftPanel } from "../shell/chrome-state.ts";
import { applyChromeState } from "../shell/bind-chrome.ts";
import { editHost } from "./edit-spec.ts";
import { currentLibrary, loadLibrary, onLibraryChange, saveToLibrary } from "./typicals-library-client.ts";
import { typicalsPaneState } from "./typicals-pane.ts";
import { bindTypicalsEvents } from "./typicals-bind-events.ts";
import { revealShown } from "./schedule-link.ts";

/**
 * The Typicals panel's wiring, delegated once on the document so a repaint
 * never loses a listener. A field commits on change, Enter or Tab, as the
 * right panel's do; after the repaint the caret comes back to the same field
 * (or the next one, for Tab) by its `data-ty-key`.
 */

let current: PlotDocument | null = null;

/** The pane renders with the document it shows; the wiring reads it from here. */
export function rememberTypicalsDocument(document: PlotDocument): void {
  current = document;
}

function say(text: string): void {
  editHost.peek()?.say(text);
}

function canEdit(): boolean {
  return panelAction.peek() !== null && saveState.get() !== "readonly";
}

function openTypical(): Typical | null {
  return current?.typicals.find((item) => item.id === typicalsPaneState.openId) ?? null;
}

function fieldsInPane(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>("[data-typicals-pane] [data-ty-key]")].filter((el) => !(el as HTMLInputElement).disabled);
}

function focusKey(key: string | null, step = 0): void {
  if (!key) return;
  const fields = fieldsInPane();
  const at = fields.findIndex((el) => el.dataset.tyKey === key);
  const next = at >= 0 ? fields[Math.max(0, Math.min(fields.length - 1, at + step))] : null;
  next?.focus({ preventScroll: false });
  if (next instanceof HTMLInputElement && next.type === "text") next.select();
}

function showError(field: HTMLElement, said: string): void {
  const why = putBack(field, said);
  const holder = field.closest(".pp-row, .ty-part, .ty-cable-row, .ty-height-row") ?? field.parentElement;
  holder?.parentElement?.querySelectorAll(".pp-error[data-ty-error]").forEach((node) => node.remove());
  const note = document.createElement("p");
  // Heard, not seen: the words show in the tip under the field, so no row moves (field-guard.ts).
  note.className = "pp-error is-heard";
  note.dataset.tyError = "";
  note.setAttribute("role", "alert");
  note.textContent = why.endsWith(".") ? why : `${why}.`;
  holder?.after(note);
  field.setAttribute("aria-invalid", "true");
  sayAtField(field, said);
  const clear = (): void => {
    window.clearTimeout(timer);
    field.removeEventListener("input", clear);
    note.remove();
    field.removeAttribute("aria-invalid");
  };
  field.addEventListener("input", clear, { once: true });
  // No red ring left on a field that holds a good value again.
  const timer = window.setTimeout(clear, REASON_MS);
}

/** A refused value typed in place: the old one comes back, picked, and the note says it is still there. */
function putBack(field: HTMLElement, why: string): string {
  if (!(field instanceof HTMLInputElement) || field.type !== "text") return why;
  const old = field.dataset.was;
  if (old === undefined || old === field.value) return why;
  field.value = old;
  if (document.activeElement === field) field.select();
  return old ? `${why.replace(/\.$/, "")}, so it is still “${old}”` : why;
}

/** One action, one undo step. A refusal comes back as words for the field. */
function send(action: PlotAction, done: string): string | null {
  const sender = panelAction.peek();
  if (!sender || !canEdit()) return "This job is open read-only";
  const refused = sender(action, done, true);
  return typeof refused === "string" ? refused : null;
}

/**
 * Where he pressed to leave the field whose commit is running: another field's
 * key, or null for anywhere else. Undefined while a key (Enter, Tab) commits.
 */
let pressedTo: string | null | undefined;

/**
 * A commit made by pressing somewhere else. The keys go where he pressed: the
 * commit used to pull them back into the field he had left a frame later, so
 * what he typed next in Part 2 went into Part 1 (broken-feel audit, 2026-11-10).
 */
function commitOnLeave(field: HTMLInputElement | HTMLTextAreaElement, to: string | null): void {
  pressedTo = to;
  try {
    commitField(field);
  } finally {
    pressedTo = undefined;
  }
}

function sendFrom(field: HTMLElement, action: PlotAction, done: string, step = 0): void {
  const key = field.dataset.tyKey ?? null;
  const to = pressedTo;
  const refused = send(action, done);
  if (refused) {
    const again = document.querySelector<HTMLElement>(`[data-typicals-pane] [data-ty-key="${CSS.escape(key ?? "")}"]`) ?? field;
    // The repaint left the saved value in the field: a refused value goes back to the old one (field rules).
    if (savedBefore !== undefined) again.dataset.was = savedBefore;
    showError(again, refused);
    again.focus();
    if (again instanceof HTMLInputElement && again.type === "text") again.select();
    return;
  }
  requestAnimationFrame(() => {
    if (to === undefined) focusKey(key, step);
    // The repaint took the field he pressed with it: it gets the keys back. A press anywhere else keeps them.
    else if (to !== null && (document.activeElement as HTMLElement | null)?.dataset?.tyKey !== to) focusKey(to);
  });
}

function editTypical(field: HTMLElement, patch: Parameters<typeof editPatch>[0], done: string, step = 0): void {
  const typical = openTypical();
  if (!typical) return;
  sendFrom(field, editPatch(patch, typical.id), done, step);
}

function editPatch(patch: Extract<PlotAction, { type: "editTypical" }>["patch"], typicalId: string): PlotAction {
  return { type: "editTypical", typicalId, patch };
}

function partsWith(typical: Typical, index: number, change: Partial<TypicalPart>): TypicalPart[] {
  // A flag turned off leaves the row, so the saved job has no "perLeaf": undefined.
  return typical.parts.map((part, at) => (at === index ? (Object.fromEntries(Object.entries({ ...part, ...change }).filter(([, v]) => v !== undefined)) as TypicalPart) : part));
}

/** The document the pane last showed. */
export function typicalsDocument(): PlotDocument | null {
  return current;
}

export { canEdit, editTypical, focusKey, openTypical, partsWith, say, send, sendFrom, showError };

/** A field's new value into its action. Null when nothing changed. */
function commitField(field: HTMLInputElement | HTMLTextAreaElement, step = 0): void {
  const was = field.dataset.was ?? "";
  savedBefore = was;
  try {
    commitFieldNow(field, was, step);
  } finally {
    savedBefore = undefined;
  }
}

/** The field's saved value while its commit runs, so a refused one can put it back. */
let savedBefore: string | undefined;

function commitFieldNow(field: HTMLInputElement | HTMLTextAreaElement, was: string, step: number): void {
  const typical = openTypical();
  const value = field instanceof HTMLInputElement && field.type === "checkbox" ? String(field.checked) : field.value;
  // A text box too: Tab committed a note, then its change on the way out sent the same words again (a second step, 30 to 60 ms).
  if ((field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && field.type !== "checkbox")) && value === was) {
    if (step) focusKey(field.dataset.tyKey ?? null, step);
    return;
  }
  field.dataset.was = value;
  const key = field.dataset.tyField ?? field.dataset.tyPartField ?? field.dataset.tyCableField;
  if (field.dataset.tyHeight) {
    commitHeight(field, was, step);
    return;
  }
  if (field.dataset.tyCable && key === "maxRunFt") {
    // Blank follows the cable; a number of feet sets it; 0 means no limit.
    const feet = value.trim() === "" ? undefined : Number(value.replace(/\s*(ft|feet|')\s*$/i, ""));
    if (feet !== undefined && !(Number.isFinite(feet) && feet >= 0)) {
      field.dataset.was = was;
      showError(field, "Type the longest run in feet, like 295. Leave it blank to follow the cable.");
      return;
    }
    sendFrom(field, { type: "editCableType", cableTypeId: field.dataset.tyCable, patch: { maxRunFt: feet === undefined ? undefined : Math.round(feet) } }, "Cable Type saved", step);
    return;
  }
  if (field.dataset.tyCable && (key === "existing" || key === "byOthers")) {
    // Off is no flag at all, so a plain cable saves as it always did.
    sendFrom(field, { type: "editCableType", cableTypeId: field.dataset.tyCable, patch: { [key]: value === "true" ? true : undefined } }, "Cable Type saved", step);
    return;
  }
  if (field.dataset.tyCable && key) {
    sendFrom(field, { type: "editCableType", cableTypeId: field.dataset.tyCable, patch: { [key]: value } }, "Cable Type saved", step);
    return;
  }
  if (!typical || !key) return;
  if (field.dataset.tyPart !== undefined) {
    const index = Number(field.dataset.tyPart);
    const checked = field instanceof HTMLInputElement && field.checked;
    // Each leaf and Part of the lock are kept only while on, as the file writes them (typicals-parse.ts).
    const change = key === "byOthers" ? { byOthers: checked } : key === "existing" ? { existing: checked } : key === "perLeaf" || key === "partOfLock" ? { [key]: checked ? true : undefined } : { [key]: value.trim() };
    editTypical(field, { parts: partsWith(typical, index, change) }, "Part saved", step);
    return;
  }
  switch (key) {
    case "family":
    case "number": {
      const pane = field.closest("[data-ty-editor]");
      const family = pane?.querySelector<HTMLInputElement>('[data-ty-field="family"]')?.value ?? typical.family;
      const number = Number(pane?.querySelector<HTMLInputElement>('[data-ty-field="number"]')?.value ?? typical.number);
      sendFrom(field, { type: "setTypicalCode", typicalId: typical.id, family, number }, `Now ${family.toUpperCase()}${number}`, step);
      return;
    }
    case "title":
    case "subtitle":
    case "cableLabelRule":
      editTypical(field, { [key]: value }, "Typical saved", step);
      return;
    case "ingress":
    case "egress":
    case "fireAlarm":
      editTypical(field, { operation: { [key]: value.trim() } }, "Operation saved", step);
      return;
    case "notes":
      editTypical(field, { notes: value.split("\n") }, "Notes saved", step);
      return;
    case "pinned":
      editTypical(field, { pinned: field instanceof HTMLInputElement && field.checked }, field instanceof HTMLInputElement && field.checked ? "Pinned to the detail Pages" : "Unpinned", step);
      return;
    case "defaultCable": {
      try {
        editTypical(field, { defaultCable: parseCableText(value, current?.cableTypes ?? []) }, "Default cable saved", step);
      } catch (error) {
        field.dataset.was = was;
        showError(field, error instanceof Error ? error.message : "That cable is not right");
      }
      return;
    }
    case "ref-sheet":
    case "ref-detail":
    case "ref-sub": {
      const drawing = typical.drawing.kind === "reference" ? typical.drawing : { kind: "reference" as const, sheet: "", detail: "", subDetail: "" };
      const name = key === "ref-sheet" ? "sheet" : key === "ref-detail" ? "detail" : "subDetail";
      editTypical(field, { drawing: { ...drawing, [name]: value.trim() } }, "Reference saved", step);
      return;
    }
  }
}

export { commitField, commitOnLeave };

/** A mounting height typed in the Mounting heights fold: one undo step, or the reason in words. */
function commitHeight(field: HTMLInputElement | HTMLTextAreaElement, was: string, step: number): void {
  const kind = field.dataset.tyHeight as PartKind;
  const text = field.value.trim().replace(/\s*(in|inches|")$/i, "");
  const heightIn = text === "" ? Number.NaN : Number(text);
  if (!Number.isFinite(heightIn)) {
    field.dataset.was = was;
    showError(field, "Type the height in inches, like 42");
    return;
  }
  const action = { type: "setMountingHeight" as const, kind, heightIn };
  sendFrom(field, action, setHeightDone(action), step);
}

/** Where the list was scrolled when a Typical opened over it; All Typicals goes back there. */
let listScroll = 0;

function paneBody(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-left-pane="typicals"] .pane-body');
}

/**
 * The open Typical's column on its detail Sheet wears the pick outline while
 * its form is up, so the form and the drawing read as one thing, as a picked
 * shape and its Shape Data do in Visio. Only while the Typicals pane shows.
 */
function markOpenOnSheet(): void {
  let style = document.querySelector<HTMLStyleElement>("style[data-ty-open-mark]");
  if (!style) {
    style = document.createElement("style");
    style.dataset.tyOpenMark = "";
    document.head.append(style);
  }
  const id = typicalsPaneState.openId;
  style.textContent = id
    ? `[data-app-frame][data-open-pane="typicals"] .detail-sheet .ds-hit[data-open-typical="${CSS.escape(id)}"] { stroke: var(--accent); stroke-width: calc(2 * var(--screen-px, 1px)); vector-effect: non-scaling-stroke; }`
    : "";
}

/** Put the pane at a scroll before the frame shows, and again after any paint that keeps the old one. */
function scrollPaneTo(top: number): void {
  const set = (): void => {
    const body = paneBody();
    if (body) body.scrollTop = top;
  };
  set();
  requestAnimationFrame(set);
}

/**
 * One Typical in the pane, alone and from its top. The keyboard lands on its
 * name, not in the Code box: a double-click that opened with a caret in a
 * field read as "type here" (Isaiah, 2026-10-21).
 */
export function showTypical(id: string): void {
  beginTypical(id);
  // Opened as the rail opens a pane: in place, its list built alone (bind-chrome.ts). The paint
  // after it then patches; with the pane shut it rebuilt the whole app, 160 to 390 ms.
  openLeftPanel("typicals");
  applyChromeState();
  repaintApp.peek()?.();
  settleTypical();
  requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-ty-editor-title]")?.focus({ preventScroll: true }));
}

/** The list's rows, top to bottom, as they stood when a Typical last opened from it. */
let listOrder: string[] = [];

/** A Typical about to open in the pane (Add and library copy repaint through their own action). */
export function beginTypical(id: string): void {
  if (typicalsPaneState.openId === null) {
    listScroll = paneBody()?.scrollTop ?? 0;
    listOrder = [...document.querySelectorAll<HTMLElement>("[data-left-panel-host] [data-ty-open]")].map((row) => row.dataset.tyOpen ?? "");
  }
  typicalsPaneState.openId = id;
}

/** After the paint that opened or shut a Typical: the sheet outline, and the pane's scroll (top, or the list's). */
export function settleTypical(): void {
  markOpenOnSheet();
  scrollPaneTo(typicalsPaneState.openId === null ? listScroll : 0);
}

/** Back to the list where he left it, with the keyboard on the row he opened. */
export function showTypicalList(): void {
  const id = typicalsPaneState.openId;
  // Where its row sat in the list, for when the row is gone (he deleted the Typical).
  const order = listOrder;
  typicalsPaneState.openId = null;
  repaintApp.peek()?.();
  settleTypical();
  if (id)
    requestAnimationFrame(() => {
      const rows = [...document.querySelectorAll<HTMLElement>("[data-left-panel-host] [data-ty-open]")];
      const own = rows.find((row) => row.dataset.tyOpen === id);
      // A deleted Typical leaves the keys on the row that took its place, not on the plan behind the panel.
      const near = rows[Math.min(Math.max(order.indexOf(id), 0), rows.length - 1)];
      (own ?? near ?? document.querySelector<HTMLElement>("[data-left-panel-host] [data-ty-add]"))?.focus({ preventScroll: true });
    });
}

let bound = false;

/** Called once from main.ts: every Typicals panel field and button, delegated. */
export function bindTypicalsPanel(): void {
  if (bound) return;
  bound = true;
  void loadLibrary();
  onLibraryChange(() => repaintApp.peek()?.());
  window.addEventListener("plot:open-typical", (event) => {
    const id = String((event as CustomEvent).detail ?? "");
    showTypical(id);
    // The pane opening can cover the detail he double-clicked: slide it back into the clear.
    requestAnimationFrame(() => revealShown(`.detail-sheet [data-open-typical="${CSS.escape(id)}"]`, "smooth"));
  });
  bindTypicalsEvents();
}

export { currentLibrary, saveToLibrary };
