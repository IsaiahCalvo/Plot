import { activeToolSet, isPaintTool, paintForTool, type PaintTool, type ToolSettings } from "../document/tool-settings.ts";
import {
  createToolSet,
  deleteToolSet,
  duplicateToolSet,
  moveToolSet,
  presetLabel,
  removePreset,
  renameToolSet,
  savePreset,
  switchToolSet,
  usePreset,
} from "../document/tool-sets.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { armTool, repaintApp } from "./contracts.ts";
import { TOOL_FACTS } from "./tool-labels.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/**
 * What the Tool sets section does when he clicks it. One set of listeners on
 * the page (the panel is repainted and patched often). Settings changes repaint
 * through `main.ts`; the panel's own state (renaming, confirming a delete, the
 * last refusal) repaints here.
 */

type Ui = { renaming: string | null; draft: string | null; confirmDelete: string | null; error: string };
const ui: Ui = { renaming: null, draft: null, confirmDelete: null, error: "" };

export function toolSetsUi(): Readonly<Ui> {
  return ui;
}

function repaint(): void {
  repaintApp.peek()?.();
}

/** Run one step on the settings. A refusal stays on screen under the set's name. */
function step(change: (settings: ToolSettings) => ToolSettings): boolean {
  try {
    const next = change(toolSettings());
    ui.error = "";
    setToolSettings(next);
    return true;
  } catch (error) {
    ui.error = failureWords("Plot can't change the Tool set", error);
    repaint();
    return false;
  }
}

function focusName(): void {
  requestAnimationFrame(() => {
    const field = document.querySelector<HTMLInputElement>("[data-toolset-name]");
    field?.focus();
    field?.select();
  });
}

function startRename(): void {
  const active = activeToolSet(toolSettings());
  ui.renaming = active.id;
  ui.draft = active.name;
  ui.confirmDelete = null;
  ui.error = "";
  repaint();
  focusName();
}

/** Enter or leaving the field. A blank name is refused and the set keeps its old one. */
function commitRename(keepOpen: boolean): void {
  const id = ui.renaming;
  if (!id) return;
  const draft = ui.draft ?? "";
  const old = toolSettings().toolSets.find((s) => s.id === id)?.name ?? "";
  if (!draft.trim()) {
    ui.error = `Type a name for the Tool set. It keeps the name ${old}.`;
    if (!keepOpen) {
      ui.renaming = null;
      ui.draft = null;
    }
    repaint();
    if (keepOpen) focusName();
    return;
  }
  ui.renaming = null;
  ui.draft = null;
  if (!step((s) => renameToolSet(s, id, draft))) return;
}

function cancelRename(): void {
  ui.renaming = null;
  ui.draft = null;
  ui.error = "";
  repaint();
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-toolset-new], [data-toolset-duplicate], [data-toolset-rename], [data-toolset-move], [data-toolset-delete], [data-toolset-delete-yes], [data-toolset-delete-no], [data-toolset-use], [data-toolset-remove], [data-toolset-save]") : null;
  if (!target || (target as HTMLButtonElement).disabled) return;
  const active = activeToolSet(toolSettings());
  const d = target.dataset;
  if (d.toolsetNew !== undefined) {
    if (step(createToolSet)) startRename();
  } else if (d.toolsetDuplicate !== undefined) {
    step((s) => duplicateToolSet(s, active.id));
  } else if (d.toolsetRename !== undefined) {
    startRename();
  } else if (d.toolsetMove) {
    step((s) => moveToolSet(s, active.id, d.toolsetMove === "-1" ? -1 : 1));
  } else if (d.toolsetDelete !== undefined) {
    ui.confirmDelete = active.id;
    repaint();
    focusSoon("[data-toolset-delete-no]");
  } else if (d.toolsetDeleteYes !== undefined) {
    ui.confirmDelete = null;
    step((s) => deleteToolSet(s, active.id));
  } else if (d.toolsetDeleteNo !== undefined) {
    keepSet();
  } else if (d.toolsetUse) {
    const picked: { tool?: PaintTool } = {};
    const used = step((s) => {
      const out = usePreset(s, d.toolsetUse!);
      picked.tool = out.tool;
      return out.settings;
    });
    if (used && picked.tool) armTool.peek()?.(picked.tool);
  } else if (d.toolsetRemove) {
    step((s) => removePreset(s, d.toolsetRemove!));
  } else if (d.toolsetSave) {
    const tool = d.toolsetSave;
    if (!isPaintTool(tool)) return;
    step((s) => {
      const paint = paintForTool(s, tool);
      return savePreset(s, tool, paint, presetLabel(TOOL_FACTS[tool].label, paint));
    });
  }
}

/** After a repaint, the keyboard lands on the new row's button, as in a dialog. */
function focusSoon(selector: string): void {
  requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));
}

/** "Keep it", or Esc on the confirm row: the set stays, focus goes back to Delete. */
function keepSet(): void {
  ui.confirmDelete = null;
  repaint();
  focusSoon("[data-toolset-delete]");
}

let installed = false;

export function installToolSetListeners(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", onClick);
  document.addEventListener("change", (event) => {
    const field = event.target;
    if (field instanceof HTMLSelectElement && field.matches("[data-toolset-switch]")) {
      ui.confirmDelete = null;
      step((s) => switchToolSet(s, field.value));
    }
  });
  document.addEventListener("input", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.matches("[data-toolset-name]")) ui.draft = event.target.value;
  });
  // On the window, ahead of the desk's own Esc, which would drop the armed tool instead.
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !ui.confirmDelete || !(event.target instanceof Element) || !event.target.closest(".tool-set-confirm")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    keepSet();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (!(event.target instanceof HTMLInputElement) || !event.target.matches("[data-toolset-name]")) return;
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      commitRename(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelRename();
    }
  }, true);
  document.addEventListener("focusout", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.matches("[data-toolset-name]") && ui.renaming) {
      // A repaint swaps the field out too; only a real leave commits.
      const field = event.target;
      setTimeout(() => {
        if (ui.renaming && document.activeElement !== field && !document.querySelector("[data-toolset-name]:focus")) commitRename(false);
      }, 150);
    }
  });
}
