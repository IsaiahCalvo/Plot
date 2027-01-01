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
import { clickSpecs } from "./terminal-editor-specs-events.ts";

/**
 * Clicks and changes in the terminal editor, delegated once on the document.
 * The key guard goes on the window at import, ahead of the desk's handlers.
 */

if (typeof window !== "undefined") window.addEventListener("keydown", onKey, true);

/** A double-click on a part in the whole wiring diagram opens that part's terminals. */
function onDouble(event: MouseEvent): void {
  const state = editorState();
  // The stage holds the pointer while a press might pan (terminal-editor-gestures.ts), so the event lands on it: look under the point.
  const hit = document.elementsFromPoint(event.clientX, event.clientY).find((el): el is SVGElement => el instanceof SVGElement && el.matches("[data-te-part-hit]")) ?? null;
  const id = hit?.dataset.tePartHit;
  if (!state || !id || !rootEl()?.contains(hit)) return;
  event.preventDefault();
  state.partId = id;
  state.wholeOpen = false;
  state.confirmDelete = null;
  state.focus = { key: "view-part" };
  renderNow();
}

function onClick(event: MouseEvent): void {
  const root = rootEl();
  const state = editorState();
  const target = event.target instanceof Element ? event.target : null;
  if (!root || !state || !target || !root.contains(target)) return;
  const hit = (selector: string): HTMLElement | null => target.closest<HTMLElement>(selector);
  if (hit("[data-te-close]")) return closeTerminalEditor();
  const view = hit("[data-te-view]");
  if (view) {
    state.wholeOpen = view.dataset.teView === "whole";
    state.focus = { key: `view-${view.dataset.teView}` };
    return renderNow();
  }
  // Tracing reads the wiring and never edits it, so it works on a read-only job too.
  const net = hit("[data-te-net]") ?? hit("[data-te-trace]");
  if (net) {
    const node = net.dataset.teNet ?? net.dataset.teTrace ?? "";
    state.trace = { node };
    state.wholeOpen = true;
    state.focus = net.dataset.teKey ? { key: net.dataset.teKey } : { key: "trace-clear" };
    return renderNow();
  }
  const show = hit("[data-te-show-problem]");
  if (show) {
    const key = show.dataset.teShowProblem ?? "";
    const on = state.trace && "problem" in state.trace && state.trace.problem === key;
    state.trace = on ? null : { problem: key };
    state.wholeOpen = true;
    state.focus = { key: `problem:${key}` };
    return renderNow();
  }
  if (hit("[data-te-trace-clear]")) {
    state.trace = null;
    state.focus = { key: "view-whole" };
    return renderNow();
  }
  if (!canEditWiring() || !editorTarget()) return;
  if (clickSpecs(target)) return;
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
    state.note = null;
    state.focus = { key: "save-name" };
    return renderNow();
  }
  if (hit("[data-te-save-cancel]")) {
    state.savingAs = false;
    state.note = null;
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

let bound = false;

/** Called once from the Typicals panel's binding. */
export function bindTerminalEditorEvents(): void {
  if (bound) return;
  bound = true;
  document.addEventListener("click", onClick);
  document.addEventListener("dblclick", onDouble);
  document.addEventListener("change", onChange);
  bindTerminalEditor();
}
