import { activeToolSet, isPaintTool, MAX_PRESETS, type ToolPreset } from "../document/tool-settings.ts";
import { toolSettings } from "../sheet/tool-settings-client.ts";
import { icon, type IconName } from "./icons.ts";
import { ppKit } from "./selection-panel.ts";
import { TOOL_FACTS } from "./tool-labels.ts";
import { tipAttrs } from "./tooltip.ts";
import { installToolSetListeners, toolSetsUi } from "./tool-sets-bind.ts";

/**
 * "Tool sets" in the right panel: Bluebeam's Tool Chest in small, on Walkthu's
 * model. Pick a set, click a saved tool to draw with it, save the armed tool
 * into the set, and manage the sets (new, duplicate, rename, move, delete).
 * They are his, not the job's, so they follow him into every job.
 */

function iconBtn(name: IconName, label: string, attrs: string, disabled = false): string {
  return `<button type="button" class="pp-btn is-icon" ${attrs} ${tipAttrs(label)} aria-label="${ppKit.esc(label)}" ${disabled ? "disabled" : ""}>${icon(name, 14)}</button>`;
}

function presetHtml(preset: ToolPreset, armedTool: string, armedOn: boolean): string {
  const { esc } = ppKit;
  const facts = TOOL_FACTS[preset.tool];
  const dash = preset.paint.stroke.dash.length > 0 ? " is-dash" : "";
  const on = armedOn && armedTool === preset.tool;
  return `
    <div class="tool-preset">
      <button type="button" class="tool-preset-arm" data-toolset-use="${esc(preset.id)}" aria-pressed="${on}" title="Draw with ${esc(preset.label)}">
        ${icon(facts.icon, 14)}<span>${esc(preset.label)}</span><i class="tool-preset-line${dash}" style="--swatch:${esc(preset.paint.stroke.color)}"></i>
      </button>
      <button type="button" class="tool-preset-drop" data-toolset-remove="${esc(preset.id)}" aria-label="Remove ${esc(preset.label)} from the set" title="Remove from the set">${icon("x", 12)}</button>
    </div>`;
}

function nameRowHtml(): string {
  const { esc, row, selectBox } = ppKit;
  const settings = toolSettings();
  const active = activeToolSet(settings);
  const ui = toolSetsUi();
  if (ui.renaming === active.id) {
    const field = `<span class="pp-input"><input type="text" data-kind="name" data-toolset-name value="${esc(ui.draft ?? active.name)}" maxlength="32" aria-label="Set name" /></span>`;
    return row("Name", field);
  }
  const options = settings.toolSets.map((set) => ({ value: set.id, label: set.name, on: set.id === active.id }));
  return row("Set", selectBox("data-toolset-switch", options, "Set"));
}

function verbsHtml(): string {
  const settings = toolSettings();
  const active = activeToolSet(settings);
  const index = settings.toolSets.indexOf(active);
  const ui = toolSetsUi();
  if (ui.confirmDelete === active.id) {
    return `
      <div class="pp-inline-actions tool-set-confirm">
        <button type="button" class="pp-btn is-danger" data-toolset-delete-yes>${icon("trash", 14)}Delete ${ppKit.esc(active.name)}</button>
        <button type="button" class="pp-btn" data-toolset-delete-no>Keep it</button>
      </div>`;
  }
  return `
    <div class="pp-inline-actions tool-set-verbs" role="group" aria-label="Set">
      ${iconBtn("plus", "New set", "data-toolset-new")}
      ${iconBtn("duplicate", "Duplicate this set", "data-toolset-duplicate")}
      ${iconBtn("pencil", "Rename this set", "data-toolset-rename")}
      ${iconBtn("arrowUp", "Move this set up", "data-toolset-move=\"-1\"", index === 0)}
      ${iconBtn("arrowDown", "Move this set down", "data-toolset-move=\"1\"", index === settings.toolSets.length - 1)}
      ${iconBtn("trash", settings.toolSets.length > 1 ? "Delete this set" : "Delete this set. You need at least one", "data-toolset-delete", settings.toolSets.length <= 1)}
    </div>`;
}

/** The whole section. `armedTool` is the tool on the desk now; a drawing tool can be saved. */
export function toolSetsSectionHtml(armedTool: string): string {
  installToolSetListeners();
  const { esc, section } = ppKit;
  const active = activeToolSet(toolSettings());
  const ui = toolSetsUi();
  const canSave = isPaintTool(armedTool) && active.presets.length < MAX_PRESETS;
  const presets = active.presets.length
    ? `<div class="tool-presets" data-toolset-presets>${active.presets.map((p) => presetHtml(p, armedTool, isPaintTool(armedTool))).join("")}</div>`
    : `<p class="pp-note tool-sets-empty">${isPaintTool(armedTool) ? "Nothing saved yet. Save this tool with its color and line, then pick it here to draw the same way again." : "Nothing saved yet. Pick a drawing tool, then save it here with its color and line."}</p>`;
  const save = isPaintTool(armedTool)
    ? `<div class="pp-actions"><button type="button" class="pp-btn" data-toolset-save="${armedTool}" ${canSave ? "" : "disabled"}>${icon("bookmarkPlus", 14)}Save ${esc(TOOL_FACTS[armedTool].label)} to this set</button></div>`
    : "";
  const error = ui.error ? `<p class="pp-error" role="alert">${esc(ui.error)}</p>` : "";
  return section("toolsets", "Saved tools", `${nameRowHtml()}${error}${verbsHtml()}${presets}${save}`, `<span class="pp-kind">${active.presets.length}</span>`);
}
