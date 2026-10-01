import {
  canEditWiring,
  caretOf,
  closeTerminalEditor,
  editorState,
  editorTarget,
  renderNow,
  rootEl,
  sendWiring,
} from "./terminal-editor.ts";
import { addConductor, addTerminal, bindTerminalEditor, commit, deleteTerminal, onKey, saveAs, splitWire } from "./terminal-editor-events.ts";

/**
 * Clicks and changes in the terminal editor, delegated once on the document.
 * The key guard goes on the window at import, ahead of the desk's handlers.
 */

if (typeof window !== "undefined") window.addEventListener("keydown", onKey, true);

function onClick(event: MouseEvent): void {
  const root = rootEl();
  const state = editorState();
  const target = event.target instanceof Element ? event.target : null;
  if (!root || !state || !target || !root.contains(target)) return;
  const hit = (selector: string): HTMLElement | null => target.closest<HTMLElement>(selector);
  if (hit("[data-te-close]")) return closeTerminalEditor();
  if (!canEditWiring() || !editorTarget()) return;
  const del = hit("[data-te-delete]");
  if (del) return deleteTerminal(del.dataset.teDelete ?? "");
  const unland = hit("[data-te-unland-delete]");
  if (unland) return deleteTerminal(unland.dataset.teUnlandDelete ?? "", true);
  if (hit("[data-te-keep]")) {
    const name = state.confirmDelete;
    state.confirmDelete = null;
    state.focus = name ? { key: `delete:${name}` } : null;
    return renderNow();
  }
  if (hit("[data-te-add]")) return addTerminal(null);
  const drop = hit("[data-te-drop-conductor]");
  if (drop) {
    const [cable, index] = splitWire(drop.dataset.teDropConductor ?? "");
    state.focus = { key: "addc" };
    sendWiring({ op: "deleteConductor", cable, conductor: index }, "Conductor deleted");
    return;
  }
  if (hit("[data-te-add-conductor]")) return addConductor();
  const fix = hit("[data-te-fix]");
  if (fix) {
    const [cable, index] = splitWire(fix.dataset.teTarget ?? "");
    state.focus = { key: `land:${cable}#${index}` };
    sendWiring({ op: "land", cable, conductor: index, to: fix.dataset.teFix === "spare" ? "spare" : "none" }, fix.dataset.teFix === "spare" ? "Marked spare" : "Unlanded");
    return;
  }
  if (hit("[data-te-save-as]")) {
    state.savingAs = true;
    state.focus = { key: "save-name" };
    return renderNow();
  }
  if (hit("[data-te-save-cancel]")) {
    state.savingAs = false;
    state.focus = { key: "save-as" };
    return renderNow();
  }
  if (hit("[data-te-save-confirm]")) return saveAs();
}

function onChange(event: Event): void {
  const root = rootEl();
  const field = event.target;
  if (!root || !(field instanceof HTMLInputElement || field instanceof HTMLSelectElement) || !root.contains(field)) return;
  const key = field.dataset.teKey ?? "";
  // The add-conductor and save-as fields wait for their button.
  if (key === "addc-color" || key === "addc-cable" || key === "save-name") return;
  // A select keeps the caret; a field the pointer left gives it to wherever the pointer went.
  const state = editorState();
  if (state && !state.focus && field instanceof HTMLSelectElement) state.focus = caretOf(field);
  commit(field);
}

function onToggle(event: Event): void {
  const details = event.target instanceof HTMLDetailsElement ? event.target : null;
  const state = editorState();
  if (details?.dataset.teWhole !== undefined && state) state.wholeOpen = details.open;
}

let bound = false;

/** Called once from the Typicals panel's binding. */
export function bindTerminalEditorEvents(): void {
  if (bound) return;
  bound = true;
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("toggle", onToggle, true);
  bindTerminalEditor();
}
