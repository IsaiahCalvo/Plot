import { importMicrosoftLabel } from "./onedrive-modal.ts";
import { barsShowHtml, barsSizeDockHtml } from "./bottom-bars.ts";
import { fillOf } from "../document/fill-style.ts";
import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import { selectionItems } from "../document/select.ts";
import { isPaintTool, paintForTool } from "../document/tool-settings.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { toolSettings } from "../sheet/tool-settings-client.ts";
import { FILE_ACCEPT } from "./file-import.ts";
import type { DeskTool } from "../sheet/draw-ui.ts";
import type { ArcConstruction, CircleConstruction } from "../document/shapes.ts";
import { chromeState, type FlyoutName } from "./chrome-state.ts";
import { icon, type IconName } from "./icons.ts";
import { MARKER_KEY, TOOL_FACTS, toolKeyHint, typedHint } from "./tool-labels.ts";
import { tipAttrs } from "./tooltip.ts";
import { renderCommandStackHtml } from "./command-bar.ts";
import { renderPlacingStackHtml } from "./place-bar.ts";
import { renderCommandLineHtml } from "./command-line.ts";
import type { DeskFocus } from "../sheet/title-block.ts";
import { keyText } from "./keymap.ts";
import { toolSetsSectionHtml } from "./tool-sets-panel.ts";
import { slot } from "./paint-slots.ts";

export { paintCommandPrompt } from "./command-bar.ts";

/**
 * Rayon's dock, measured: a white 608 x 68 card 16px above the bottom of the
 * canvas, radius 12, padding 5. Groups are 2 x 2 grids of 28px buttons with a
 * 16px caret column; the caret opens the group's menu above it. Faces are
 * fixed, like Rayon's. While a command runs its bar stands above the dock,
 * and Ctrl+K or typing puts the command line in the same slot.
 *
 * Undo, Redo, Snap and zoom live in the bottom-right strip, not here.
 */



/** One control in the dock: a tool it arms, or a verb it forwards to. */
type Entry =
  | { kind: "tool"; tool: DeskTool }
  | { kind: "verb"; label: string; icon: IconName; key?: string; attrs: string }
  | { kind: "file"; label: string; icon: IconName };

type Group = { id: FlyoutName; title: string; faces: readonly Entry[]; menu: readonly Entry[] };

const t = (tool: DeskTool): Entry => ({ kind: "tool", tool });
const floorPlan: Entry = { kind: "file", label: "Import plan or data", icon: "image" };
const block: Entry = { kind: "verb", label: "Block", icon: "block", get key() { return keyText("panel-stencil"); }, attrs: "data-focus-stencil" };
const notesFrame: Entry = { kind: "verb", label: "Keynotes frame", icon: "notes", key: "N", attrs: `data-forward="[data-add-notes]"` };
const marker: Entry = { kind: "verb", label: "Keynote", icon: "marker", key: MARKER_KEY, attrs: `data-forward="[data-place-marker]"` };
const calibrate: Entry = { kind: "verb", label: "Calibrate Drawing Scale", icon: "ruler", attrs: `data-forward="[data-calibrate-start]"` };
const mapBackground: Entry = { kind: "verb", label: "Map background…", icon: "map", attrs: "data-map-open" };
const importSvg: Entry = { kind: "verb", label: "Import SVG…", icon: "file", attrs: "data-import-svg" };
const group: Entry = { kind: "verb", label: "Group", icon: "group", get key() { return keyText("group"); }, attrs: `data-forward="[data-group-pick]"` };
const ungroup: Entry = { kind: "verb", label: "Ungroup", icon: "ungroup", get key() { return keyText("ungroup"); }, attrs: `data-forward="[data-ungroup-pick]"` };

export const DOCK_GROUPS: readonly Group[] = [
  // Rayon's Elements, all four: Wall, Opening, Location and Location divider.
  // Pathway rides in the menu: cable routes are drawn on the rooms these make.
  { id: "g-elements", title: "Elements", faces: [t("wall"), t("opening"), t("zone"), t("divider")], menu: [t("wall"), t("opening"), t("zone"), t("divider"), t("pathway")] },
  { id: "g-lines", title: "Lines", faces: [t("line"), t("polyline"), t("arc"), t("arrow")], menu: [t("line"), t("polyline"), t("arc"), t("spline"), t("arrow")] },
  { id: "g-shapes", title: "Annotations", faces: [t("rectangle"), t("circle"), t("polygon"), t("cloud")], menu: [t("rectangle"), t("circle"), t("ttr"), t("ttt"), t("polygon"), t("cloud"), t("hatch")] },
  { id: "g-annotate", title: "Annotate", faces: [t("dimension"), t("callout"), t("text"), t("measure")], menu: [t("dimension"), t("measure"), t("text"), t("callout"), t("matchline"), t("arrow"), t("pen"), t("highlighter"), t("freehand")] },
  { id: "g-place", title: "Place", faces: [floorPlan, block, notesFrame, marker], menu: [floorPlan, mapBackground, importSvg, calibrate, t("cropplan"), block, notesFrame, marker, t("view")] },
  { id: "g-modify", title: "Modify", faces: [t("move"), t("copy"), t("rotate"), t("erase")], menu: [t("move"), t("copy"), t("stretch"), t("rotate"), t("scale"), t("mirror"), t("array"), t("polar"), t("patharray"), t("align"), t("offset")] },
  { id: "g-edit", title: "Edit", faces: [t("trim"), t("fillet"), group, ungroup], menu: [t("trim"), t("extend"), t("lengthen"), t("erase"), t("fillet"), t("chamfer"), t("join"), t("explode"), t("break"), t("divide"), t("matchprop"), group, ungroup] },
];

function faceHtml(entry: Entry, armed: DeskTool): string {
  if (entry.kind === "tool") {
    const facts = TOOL_FACTS[entry.tool];
    return `<button type="button" class="dock-btn" data-desk-tool="${entry.tool}" aria-pressed="${armed === entry.tool}" ${tipAttrs(facts.label, toolKeyHint(entry.tool))}>${icon(facts.icon)}</button>`;
  }
  if (entry.kind === "file") {
    return `<label class="dock-btn" ${tipAttrs(entry.label)}>${icon(entry.icon)}<input type="file" class="sr-file" data-underlay-file accept="${FILE_ACCEPT}" tabindex="-1" /></label>`;
  }
  return `<button type="button" class="dock-btn" ${entry.attrs} ${tipAttrs(entry.label, typedHint(entry.key))}>${icon(entry.icon)}</button>`;
}

function menuRowHtml(entry: Entry, armed: DeskTool): string {
  if (entry.kind === "tool") {
    const facts = TOOL_FACTS[entry.tool];
    return `<button type="button" class="menu-item" role="menuitem" data-desk-tool="${entry.tool}" data-face aria-current="${armed === entry.tool}">${icon(facts.icon)}<span>${facts.label}</span>${toolKeyHint(entry.tool) ? `<kbd>${toolKeyHint(entry.tool)}</kbd>` : ""}</button>`;
  }
  if (entry.kind === "file") {
    // Both words, shown by the dock slot's `data-has-underlay`: the dock is then
    // the same markup on a plan Sheet and on a schedule, so a Sheet switch keeps
    // its 480 nodes instead of building them again (8 ms a switch, 2026-10-21).
    return `<label class="menu-item" role="menuitem">${icon(entry.icon)}<span>Import plan or data…</span><input type="file" class="sr-file" data-underlay-file accept="${FILE_ACCEPT}" /></label>
      <button type="button" class="menu-item" role="menuitem" data-microsoft-import="import">${icon(entry.icon)}<span>${importMicrosoftLabel}</span></button>`;
  }
  return `<button type="button" class="menu-item" role="menuitem" data-face ${entry.attrs}>${icon(entry.icon)}<span>${entry.label}</span>${entry.key ? `<kbd>${typedHint(entry.key)}</kbd>` : ""}</button>`;
}

function groupHtml(group: Group, armed: DeskTool): string {
  const open = chromeState().flyout === group.id;
  const on = group.faces.some((entry) => entry.kind === "tool" && entry.tool === armed);
  // On a narrow canvas the 2 x 2 grid folds to one face, Rayon's group menu:
  // the armed tool when it lives in this group, otherwise the group's first.
  const armedEntry = [...group.faces, ...group.menu].find((entry) => entry.kind === "tool" && entry.tool === armed);
  const lead = armedEntry ?? group.faces[0]!;
  return `
      <div class="dock-grp" data-dock-group="${group.id}">
        <div class="dock-grid">${group.faces.map((entry) => faceHtml(entry, armed)).join("")}</div>
        <div class="dock-lead">${faceHtml(lead, armed)}</div>
        <span class="dock-menu-anchor">
          <button type="button" class="dock-caret ${on ? "is-on" : ""}" data-flyout="${group.id}" aria-expanded="${open}" aria-haspopup="menu" ${tipAttrs(`${group.title} tools`)}>${icon("caret", 12)}</button>
          <div class="popover flyout dock-menu" role="menu" aria-label="${group.title}" ${open ? "" : "hidden"}>
            <p class="menu-group">${group.title}</p>
            ${group.menu.map((entry) => menuRowHtml(entry, armed)).join("")}
          </div>
        </span>
      </div>`;
}

/**
 * The one true address of each verb `main.ts` and `desk.ts` already bind by a
 * single selector. Visible controls carry `data-forward` and click these.
 */
function proxyActionsHtml(hasUnderlay: boolean): string {
  return `
    <div class="chrome-proxies" aria-hidden="true">
      <input type="file" tabindex="-1" data-underlay-file data-underlay-proxy accept="${FILE_ACCEPT}" />
      <button type="button" tabindex="-1" data-calibrate-start ${hasUnderlay ? "" : "disabled"}>Calibrate Drawing Scale</button>
      <button type="button" tabindex="-1" data-add-notes>Keynotes frame</button>
      <button type="button" tabindex="-1" data-place-marker>Keynote</button>
      <button type="button" tabindex="-1" data-group-pick>Group</button>
      <button type="button" tabindex="-1" data-ungroup-pick>Ungroup</button>
      <button type="button" tabindex="-1" data-delete-selected>Delete</button>
    </div>`;
}

/**
 * Tool sets on the dock (right-rail redesign, 2026-10-07): they are tools, so
 * they live with the tools. One button opens the set above the dock, the way
 * a group's caret opens its menu; it was 155 px at the foot of the rail.
 */
function toolSetsDockHtml(armed: DeskTool): string {
  const open = chromeState().flyout === "g-sets";
  // Search sits under Tool sets at the far right (Isaiah, 2026-11-03), where it
  // opens its strip; Pan and Select took its place at the far left.
  return `
      <div class="dock-grp is-single" data-dock-group="g-sets">
        <div class="dock-grid is-single">
          <span class="dock-menu-anchor dock-sets-anchor">
            <button type="button" class="dock-btn" data-flyout="g-sets" aria-expanded="${open}" aria-haspopup="dialog" ${tipAttrs("Tool sets")}>${icon("bookmarkPlus")}</button>
            <div class="popover flyout dock-menu dock-sets pp" role="dialog" aria-label="Tool sets" ${open ? "" : "hidden"}>${toolSetsSectionHtml(armed)}</div>
          </span>
          <button type="button" class="dock-btn" data-open-command-line aria-pressed="${chromeState().commandLine.open}" ${tipAttrs("Search", keyText("command-line"))}>${icon("search")}</button>
        </div>
      </div>`;
}

export function renderDockHtml(input: { tool: DeskTool }): string {
  const armed = input.tool;
  const select = TOOL_FACTS.select;
  const pan = TOOL_FACTS.pan;
  // Survey's navigation pair: Pan over Select. Holding Space pans with any tool.
  return `
    <div class="dock" role="toolbar" aria-label="Tools" data-dock>
      <div class="dock-grp is-single">
        <div class="dock-grid is-single">
          <button type="button" class="dock-btn" data-desk-tool="pan" aria-pressed="${armed === "pan"}" ${tipAttrs(pan.label, "Hold Space")}>${icon(pan.icon)}</button>
          <button type="button" class="dock-btn" data-desk-tool="select" aria-pressed="${armed === "select"}" ${tipAttrs(select.label, toolKeyHint("select"))}>${icon("select")}</button>
        </div>
      </div>
      ${DOCK_GROUPS.map((group) => `<span class="dock-sep" aria-hidden="true"></span>${groupHtml(group, armed)}`).join("")}
      <span class="dock-sep" aria-hidden="true"></span>
      ${toolSetsDockHtml(armed)}
      ${barsSizeDockHtml()}
    </div>`;
}

export function renderToolBarHtml(input: {
  tool: DeskTool;
  hasUnderlay: boolean;
  /** The Sheet has a Drawing Scale, so typed distances are real feet and inches. */
  scaled?: boolean;
  circle?: CircleConstruction;
  arc?: ArcConstruction;
  /** Title block mode dims the dock (edit-mode.css); the mode strip is up top. */
  focus?: DeskFocus;
}): string {
  const line = chromeState().commandLine;
  const command = line.open ? "" : renderCommandStackHtml({ tool: input.tool, circle: input.circle, arc: input.arc, scaled: input.scaled });
  const placing = line.open || command ? "" : renderPlacingStackHtml();
  // Search opens a one-row strip on the dock's top edge; the dock stays.
  const body = line.open
    ? `<div class="dock-search-host">${renderCommandLineHtml()}${renderDockHtml(input)}</div>`
    : `${command || placing}${renderDockHtml(input)}`;
  // The tools stay while one is in use, as Survey's tool bar does, so the next
  // tool is one click away; the command's own row stands above them (KAL-989).
  // They share a slot, so arming a tool patches it instead of rebuilding the app
  // (a 200 to 300 ms stall after each tool button, 2026-10-21).
  return `
    <div class="dock-slot" data-dock-slot data-slot-shows="${line.open ? "command-line" : command || placing ? "command" : "dock"}" data-edit-mode="${input.focus ?? "sheet"}" data-has-underlay="${input.hasUnderlay}">
      ${slot("dock", body)}
    </div>
    ${barsShowHtml()}
    ${proxyActionsHtml(input.hasUnderlay)}`;
}

export function renderOpacityPill(document: PlotDocument | undefined, sheet: Sheet | null, tool: DeskTool): string {
  if (!document || !sheet) return "";
  const ids = new Set(selectionItems(document.selection).filter((item) => item.kind === "shape").map((item) => item.id));
  const shapes = sheet.shapes.filter((shape) => ids.has(shape.id) && !isLayerLocked(sheet.layerStates, shape.layerId) && !isLayerHidden(sheet.layerStates, shape.layerId));
  const armed = isPaintTool(tool) ? paintForTool(toolSettings(), tool) : null;
  if (!armed && !shapes.length) return "";
  const fills = armed ? [armed.fill] : shapes.map(fillOf);
  const fillValues = fills.flatMap((fill) => fill && fill.kind !== "none" ? [fill.opacity ?? 1] : []);
  const values = [...(armed ? [armed.stroke.opacity ?? 1] : shapes.map((shape) => shape.stroke.opacity ?? 1)), ...fillValues];
  const percents = new Set(values.map((opacity) => Math.round(opacity * 100)));
  const percent = percents.size === 1 ? [...percents][0] : undefined;
  const targets = armed ? `data-fs-tool="${tool}"` : `data-fs-ids="${shapes.map((shape) => shape.id).join(",")}"`;
  return `<button type="button" class="opacity-pill" data-opacity-pill ${targets} ${fillValues.length ? "data-opacity-fill" : ""} data-fs-opacity="${percent ?? ""}" aria-haspopup="dialog" aria-expanded="false">Opacity <span>${percent === undefined ? "Mixed" : percent + "%"}</span></button>`;
}
