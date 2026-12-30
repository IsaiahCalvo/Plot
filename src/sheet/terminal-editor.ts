import type { PlotDocument } from "../document/model.ts";
import type { PartSpec, TypicalSpec } from "../document/typical-gen/types.ts";
import type { WiringEdit } from "../document/typical-wiring.ts";
import { typicalCode, type Typical } from "../document/typicals.ts";
import { currentDocument, historyFacts, saveState } from "../shell/contracts.ts";
import { icon } from "../shell/icons.ts";
import { morphInner } from "../shell/paint-slots.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { applyCameras } from "./terminal-editor-camera.ts";
import { editorFootHtml } from "./terminal-editor-panes.ts";
import type { SpecsAi } from "./terminal-editor-specs.ts";
import type { TraceTarget } from "./terminal-trace.ts";
import { editorBodyHtml, esc } from "./terminal-editor-view.ts";
import { currentLibrary } from "./typicals-library-client.ts";
import "../styles/terminal-editor.css";

/**
 * The terminal editor: one part of one Typical, opened from the Typicals
 * panel ("Edit part"). A modal on `document.body`, so the app's repaints
 * leave it be; it repaints itself from the job after every edit, undo or
 * redo, and puts the caret back on the same row and column. Every edit is one
 * `editTypicalWiring` action, so one undo step.
 */

export type EditorState = {
  typicalId: string;
  partId: string;
  confirmDelete: string | null;
  savingAs: boolean;
  /** A refusal, shown under the title. */
  note: string | null;
  /** Words about the library ("Saved to the EDC library"). */
  status: string | null;
  wholeOpen: boolean;
  /** The lit circuit on the whole wiring diagram: a clicked wire or a finding. */
  trace: TraceTarget;
  /** The "Fill with your AI" card, when it is open. */
  specsAi: SpecsAi | null;
  /** The Specs field whose value was just saved. The next repaint shows it as saved. */
  sent?: HTMLInputElement | null;
  /** Where the caret goes after the next repaint: a row and column, or a key. A drop by hand shows no keyboard ring there. */
  focus: (({ row: number; col: string } | { key: string }) & { byHand?: boolean }) | null;
};

let state: EditorState | null = null;
/** Opening puts the caret in the first name without selecting it: a blue block of words read as a slip. */
let opening = false;
let unwatch: (() => void) | null = null;
let timer = 0;

export function editorState(): EditorState | null {
  return state;
}

export function editorDocument(): PlotDocument | null {
  return currentDocument.peek()?.() ?? null;
}

export function editorTarget(): { typical: Typical; spec: TypicalSpec; part: PartSpec } | null {
  if (!state) return null;
  const typical = editorDocument()?.typicals.find((item) => item.id === state!.typicalId);
  const spec = typical?.wiring;
  const part = spec?.parts.find((p) => p.id === state!.partId);
  return typical && spec && part ? { typical, spec, part } : null;
}

export function canEditWiring(): boolean {
  return panelAction.peek() !== null && saveState.get() !== "readonly";
}

export function rootEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-terminal-editor]");
}

/** One edit, one undo step. A refusal comes back as words under the table. */
/** One wiring edit. `now` draws the window in the same task, for a click: nothing waits on focus to move, and the app and the window lay out once. */
export function sendWiring(edit: WiringEdit, done: string, now = false): boolean {
  const target = editorTarget();
  const sender = panelAction.peek();
  if (!state || !target || !sender || !canEditWiring()) return false;
  const refused = sender({ type: "editTypicalWiring", typicalId: target.typical.id, edit }, done, true);
  state.note = typeof refused === "string" ? refused : null;
  state.status = null;
  if (now) renderNow();
  else scheduleRender();
  return typeof refused !== "string";
}

export function setNote(note: string | null): void {
  if (!state) return;
  state.note = note;
  scheduleRender();
}

export function openTerminalEditor(typicalId: string, partId: string): void {
  state = { typicalId, partId, confirmDelete: null, savingAs: false, note: null, status: null, wholeOpen: false, trace: null, specsAi: null, focus: { row: 0, col: "name" } };
  opening = true;
  unwatch?.();
  unwatch = historyFacts.peek()?.onChange(() => scheduleRender()) ?? null;
  renderNow();
}

export function closeTerminalEditor(): void {
  const back = state ? `[data-ty-terminals="${CSS.escape(state.partId)}"]` : null;
  state = null;
  unwatch?.();
  unwatch = null;
  rootEl()?.remove();
  if (back) requestAnimationFrame(() => document.querySelector<HTMLElement>(back)?.focus());
}

/** After the browser finishes the key or click that made the edit (Tab has moved focus by then). */
export function scheduleRender(): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(renderNow, 0);
}

function caretNow(): EditorState["focus"] {
  return caretOf(document.activeElement);
}

/** A field's place as a row and column (it survives a rename), or its key. */
export function caretOf(active: Element | null): EditorState["focus"] {
  const root = rootEl();
  if (!(active instanceof HTMLElement) || !root?.contains(active) || !active.dataset.teKey) return null;
  const row = active.closest<HTMLElement>("tr[data-te-index]");
  const col = active.dataset.teKey.split(":")[0]!;
  return row ? { row: Number(row.dataset.teIndex), col } : { key: active.dataset.teKey };
}

function restore(root: HTMLElement, focus: EditorState["focus"]): void {
  if (!focus) return;
  let el: HTMLElement | null = null;
  if ("key" in focus) el = root.querySelector<HTMLElement>(`[data-te-key="${CSS.escape(focus.key)}"]`);
  else {
    const rows = [...root.querySelectorAll<HTMLElement>("tr[data-te-index]")];
    const row = rows[Math.max(0, Math.min(rows.length - 1, focus.row))];
    el = row?.querySelector<HTMLElement>(`[data-te-key^="${CSS.escape(focus.col)}:"]`) ?? root.querySelector<HTMLElement>('[data-te-key="add"]');
  }
  // Already there (the window changed in place): focusing it again only forced a layout.
  if (el && el === document.activeElement) return;
  el?.focus((focus.byHand ? { focusVisible: false } : {}) as FocusOptions);
  if (el instanceof HTMLInputElement && !opening) el.select();
}

/**
 * The field he is still in reads as it was saved: "0.4 A" reads 400. The repaint leaves a focused field alone, and
 * the browser then saw words he had not saved as he left it: "12 VDC" saved twice, and Tab stayed on the field.
 */
function showSaved(field: HTMLInputElement | null): void {
  if (!field?.isConnected || field.value === field.defaultValue) return;
  field.value = field.defaultValue;
  field.dataset.was = field.defaultValue;
}

export function renderNow(): void {
  window.clearTimeout(timer);
  const target = editorTarget();
  if (!state || !target) {
    if (state) closeTerminalEditor();
    return;
  }
  const focus = state.focus ?? caretNow();
  state.focus = null;
  let root = rootEl();
  if (!root) {
    root = document.createElement("div");
    root.className = "dialog-backdrop te-backdrop";
    root.dataset.terminalEditor = "";
    document.body.append(root);
  } else {
    // Each edit draws the dialog again: only opening it may play the pop-in, or every edit blinks it.
    root.dataset.shown = "";
  }
  const scroll = root.querySelector(".te-left")?.scrollTop ?? 0;
  const edit = canEditWiring();
  const view = { code: typicalCode(target.typical), spec: target.spec, part: target.part, edit, confirmDelete: state.confirmDelete, savingAs: state.savingAs, libraryParts: currentLibrary().parts ?? [], note: state.status, refused: state.note, wholeOpen: state.wholeOpen, trace: state.trace, specsAi: state.specsAi };
  const html = `<section class="dialog te-dialog" role="dialog" aria-modal="true" aria-labelledby="te-title">
      <div class="dialog-head te-head"><h2 id="te-title">${esc(`Terminals and specs: ${target.part.label}`)} <span class="te-code num">${esc(view.code)}</span></h2>
        <button type="button" class="p-btn is-icon dialog-x" data-te-close data-te-key="close" aria-label="Close the terminal editor" data-tip="Close">${icon("x", 16)}</button></div>
      <div class="te-body">${editorBodyHtml(view)}</div>
      ${editorFootHtml(view)}
    </section>`;
  // An edit changes the window in place (paint-slots.ts): the dialog keeps its nodes, its focus trap
  // and the field or button he is on. Rebuilt whole, Add terminal took 30 to 140 ms here.
  if (root.querySelector(":scope > .te-dialog")) morphInner(root, html);
  else root.innerHTML = html;
  const left = root.querySelector(".te-left");
  if (left) left.scrollTop = scroll;
  applyCameras(root, `${state.typicalId}/${state.partId}`);
  showSaved(state.sent ?? null);
  state.sent = null;
  restore(root, focus ?? { key: "close" });
  opening = false;
}
