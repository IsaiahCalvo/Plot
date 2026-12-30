import { TERMINAL_KINDS, type TerminalKind } from "../document/typical-gen/types.ts";
import { landingFromKey } from "../document/typical-wiring-check.ts";
import { wiresOn } from "../document/typical-wiring.ts";
import { isRedoKeyEvent, isUndoKeyEvent } from "../document/history.ts";
import { historyStep } from "../shell/contracts.ts";
import { matchesShortcut } from "../shell/keymap.ts";
import {
  canEditWiring,
  closeTerminalEditor,
  editorState,
  editorTarget,
  renderNow,
  rootEl,
  scheduleRender,
  sendWiring,
  setNote,
} from "./terminal-editor.ts";
import { bindTerminalDrags, cancelTerminalDrag } from "./terminal-editor-drag.ts";
import { bindSpecs, closeSpecsAi, commitSpec } from "./terminal-editor-specs-events.ts";
import { bindStageGestures, stageKey } from "./terminal-editor-gestures.ts";
import { currentLibrary, savePartToLibraryFile } from "./typicals-library-client.ts";

/**
 * The terminal editor's keys, clicks and changes. Keys are caught on the
 * window before the desk's own handlers (registered first, at import), so a
 * Delete or an arrow in the editor never reaches a Device on the plan.
 * Tab and Shift+Tab are the browser's; Enter commits and goes to the same
 * field on the next row, as a spreadsheet does.
 */

function rowIndexOf(el: Element | null): number | null {
  const row = el?.closest<HTMLElement>("tr[data-te-index]");
  return row ? Number(row.dataset.teIndex) : null;
}

function termOf(el: Element | null): string | null {
  return el?.closest<HTMLElement>("tr[data-te-row]")?.dataset.teRow ?? null;
}

function col(el: HTMLElement): string {
  return (el.dataset.teKey ?? "").split(":")[0]!;
}

/** A text field's new value into its edit. False when nothing changed. */
function commit(field: HTMLInputElement | HTMLSelectElement): boolean {
  const target = editorTarget();
  const key = field.dataset.teKey ?? "";
  if (!target || !canEditWiring()) return false;
  const was = field.dataset.was;
  if (field instanceof HTMLInputElement && field.value === was) {
    // The saved value typed back leaves nothing to save, so the last refusal has nothing left to say.
    if (editorState()?.note) setNote(null);
    return false;
  }
  if (field instanceof HTMLInputElement) field.dataset.was = field.value;
  const spec = commitSpec(field);
  if (spec !== null) return spec;
  const part = target.part.id;
  const name = termOf(field);
  const kind = col(field);
  if (name && kind === "name") return sendWiring({ op: "renameTerminal", part, terminal: name, label: field.value }, "Terminal renamed");
  if (name && kind === "pin") return sendWiring({ op: "setTerminal", part, terminal: name, pin: field.value }, "Pin saved");
  if (name && kind === "lead") return sendWiring({ op: "setTerminal", part, terminal: name, lead: field.value }, "Lead color saved");
  if (name && kind === "kind" && TERMINAL_KINDS.includes(field.value as TerminalKind)) return sendWiring({ op: "setTerminal", part, terminal: name, kind: field.value as TerminalKind }, "Kind saved");
  if (field.dataset.teLand) {
    const [cable, index] = splitWire(field.dataset.teLand);
    return sendWiring({ op: "land", cable, conductor: index, to: landingFromKey(field.value) }, "Conductor landed");
  }
  if (field.dataset.teWallMount !== undefined && (field.value === "semiFlush" || field.value === "surface")) {
    return sendWiring({ op: "setWallMount", part, mount: field.value }, field.value === "surface" ? "Intercom on its surface box" : "Intercom semi-flush");
  }
  if (field.dataset.teHome) return sendWiring({ op: "setHome", cable: field.dataset.teHome, home: field.value }, "Home run saved");
  if (field.dataset.teUsePart !== undefined && field.value) {
    const chosen = (currentLibrary().parts ?? []).find((p) => p.id === field.value);
    return chosen ? sendWiring({ op: "replacePart", part, with: chosen.part }, `Now ${chosen.name}; land its wires`) : false;
  }
  return false;
}

export function splitWire(id: string): [string, number] {
  const at = id.lastIndexOf("#");
  return [id.slice(0, at), Number(id.slice(at + 1))];
}

/** Delete a terminal; with a wire on it, ask first (offer to unland). */
function deleteTerminal(name: string, unland = false): void {
  const target = editorTarget();
  const state = editorState();
  if (!target || !state) return;
  const index = target.part.terminals.findIndex((t) => t.name === name);
  if (!unland && wiresOn(target.spec, target.part.id, name).length > 0) {
    state.confirmDelete = name;
    state.focus = { key: `confirm:${name}` };
    renderNow();
    return;
  }
  state.confirmDelete = null;
  state.focus = { row: index, col: "name" };
  sendWiring({ op: "deleteTerminal", part: target.part.id, terminal: name, unland }, unland ? "Terminal deleted; its wires are unlanded" : "Terminal deleted");
}

function addTerminal(after: number | null): void {
  const target = editorTarget();
  const state = editorState();
  if (!target || !state) return;
  const at = after === null ? target.part.terminals.length : after + 1;
  state.focus = { row: at, col: "name" };
  sendWiring({ op: "addTerminal", part: target.part.id, at }, "Terminal added; type its name", true);
}

/** `byHand`: a drop, drawn at once, whose caret shows no keyboard ring. */
function moveTerminal(name: string, to: number, column: string, byHand = false): void {
  const target = editorTarget();
  const state = editorState();
  if (!target || !state) return;
  state.focus = { row: Math.max(0, Math.min(target.part.terminals.length - 1, to)), col: column, byHand };
  sendWiring({ op: "moveTerminal", part: target.part.id, terminal: name, to }, "Terminal moved", byHand);
}

export { addTerminal, commit, deleteTerminal, moveTerminal };

function onKey(event: KeyboardEvent): void {
  const root = rootEl();
  const state = editorState();
  if (!root || !state) return;
  // The editor is modal: no key in it reaches the desk.
  event.stopImmediatePropagation();
  const el = event.target instanceof HTMLElement && root.contains(event.target) ? event.target : null;
  const text = el instanceof HTMLInputElement ? el : null;
  if (event.key === "Escape") {
    event.preventDefault();
    // A drag under way is called off first (draw.io: Esc resets the handler), and the editor stays.
    if (cancelTerminalDrag()) return;
    if (text && text.value !== (text.dataset.was ?? "")) text.value = text.dataset.was ?? "";
    else if (state.specsAi) closeSpecsAi();
    else if (state.confirmDelete || state.savingAs) {
      state.confirmDelete = null;
      state.savingAs = false;
      renderNow();
    } else if (state.trace) {
      // A traced circuit goes first, as its X does; the next Esc closes the editor (inner state first, as a pane's Esc).
      state.trace = null;
      renderNow();
    } else closeTerminalEditor();
    return;
  }
  // The pasted answer's own box keeps its undo, its arrows and its Enter.
  if (el instanceof HTMLTextAreaElement && event.key !== "Tab") return;
  if (stageKey(event)) return;
  if (isUndoKeyEvent(event) || isRedoKeyEvent(event)) {
    if (text && text.value !== (text.dataset.was ?? "")) return; // the field's own text undo first
    event.preventDefault();
    historyStep.peek()?.(isUndoKeyEvent(event) ? "undo" : "redo");
    return;
  }
  if (event.key === "Tab" && trapTab(root, event.shiftKey)) {
    event.preventDefault();
    return;
  }
  if (event.key === "Tab" && text && text.value !== (text.dataset.was ?? "") && editorState()) {
    // Tab out of a changed field: say where the caret goes first, then save,
    // so the repaint after the save lands it there (a rename renames the row).
    event.preventDefault();
    const list = focusables(root);
    const next = list[list.indexOf(text) + (event.shiftKey ? -1 : 1)];
    const nextRow = next ? rowIndexOf(next) : null;
    editorState()!.focus = next?.dataset.teKey ? (nextRow !== null ? { row: nextRow, col: col(next) } : { key: next.dataset.teKey }) : null;
    if (!commit(text)) next?.focus();
    return;
  }
  if (!el || !canEditWiring()) return;
  const row = rowIndexOf(el);
  // The row's terminal as it is after `commit` (a rename gives it a new name).
  const nameNow = (): string | null => (row === null ? null : editorTarget()?.part.terminals[row]?.name ?? null);
  if (matchesShortcut(event, "row-add")) {
    event.preventDefault();
    if (text) commit(text);
    addTerminal(row);
    return;
  }
  if (row !== null && (matchesShortcut(event, "row-delete") || (el.dataset.teGrip !== undefined && matchesShortcut(event, "delete")))) {
    event.preventDefault();
    if (text) commit(text);
    const name = nameNow();
    if (name) deleteTerminal(name);
    return;
  }
  if (row !== null && (matchesShortcut(event, "sheet-earlier") || matchesShortcut(event, "sheet-later"))) {
    event.preventDefault();
    if (text) commit(text);
    const name = nameNow();
    if (name) moveTerminal(name, row + (matchesShortcut(event, "sheet-earlier") ? -1 : 1), col(el));
    return;
  }
  if (event.key === "Enter" && text && !event.isComposing && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    onEnter(text, row);
  }
}

/** The editor is modal: Tab off the last control comes back to the first, and Shift+Tab the other way. */
function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("input, select, textarea, button, [tabindex]:not([tabindex='-1'])")].filter(
    (el) => !(el as HTMLButtonElement).disabled && el.getClientRects().length > 0,
  );
}

function trapTab(root: HTMLElement, back: boolean): boolean {
  const all = focusables(root);
  const active = document.activeElement as HTMLElement | null;
  const first = all[0];
  const last = all.at(-1);
  if (!first || !last) return false;
  const inside = active ? root.contains(active) : false;
  if (!inside || (!back && active === last)) {
    if (active instanceof HTMLInputElement || active instanceof HTMLSelectElement) commitOnLeave(active);
    first.focus();
    return true;
  }
  if (back && active === first) {
    last.focus();
    return true;
  }
  return false;
}

function commitOnLeave(field: HTMLInputElement | HTMLSelectElement): void {
  if (field instanceof HTMLInputElement && field.value !== (field.dataset.was ?? "")) commit(field);
}

function onEnter(text: HTMLInputElement, row: number | null): void {
  const state = editorState();
  if (!state) return;
  if (text.dataset.teKey === "addc-color") return void addConductor();
  if (text.dataset.teKey === "save-name") return void saveAs();
  if (row !== null) state.focus = { row: row + 1, col: col(text) };
  if (!commit(text)) {
    // Nothing to save: just go down a row.
    renderNow();
  }
}

function addConductor(): void {
  const root = rootEl();
  const cable = root?.querySelector<HTMLSelectElement>('[data-te-key="addc-cable"]')?.value ?? "";
  const color = root?.querySelector<HTMLInputElement>('[data-te-key="addc-color"]')?.value.trim() ?? "";
  const state = editorState();
  if (!state || !cable) return;
  state.focus = { key: "addc-color" };
  sendWiring({ op: "addConductor", cable, color }, `${color} added to the cable`);
}

function saveAs(): void {
  const target = editorTarget();
  const state = editorState();
  const field = rootEl()?.querySelector<HTMLInputElement>('[data-te-key="save-name"]');
  if (!target || !state || !field) return;
  const name = field.value.trim() || field.placeholder;
  void savePartToLibraryFile(name, target.part)
    .then(() => {
      state.savingAs = false;
      state.status = `Saved to the library as ${name}. Any Typical can use it now.`;
      state.focus = { key: "save-as" };
      scheduleRender();
    })
    .catch((error: unknown) => {
      state.note = error instanceof Error ? error.message : "Plot can't save the part";
      scheduleRender();
    });
}

export { addConductor, onKey, saveAs };

export function bindTerminalEditor(): void {
  bindTerminalDrags();
  bindSpecs();
  bindStageGestures();
}
