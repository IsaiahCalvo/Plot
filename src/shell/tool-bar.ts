import { SELECT_MODES, selectMode } from "../sheet/select-mode.ts";
import { importMicrosoftLabel } from "./onedrive-modal.ts";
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
import { barsButtonTip, barsHaveRoom } from "./bottom-bars.ts";

export { paintCommandPrompt } from "./command-bar.ts";

/**
 * Rayon's dock: a card 16px above the bottom of the canvas, radius 12, padding 5.
 * Groups are 2 x 2 grids of 28px buttons. The group's name stands under them with a
 * caret and opens its whole list above it (Isaiah, Dec 30: "I have no idea how this
 * toolset works", KAL-1071); on one line only the caret shows. Faces are fixed. While a command runs its bar stands above the dock,
 * and Ctrl+K or typing puts the command line in the same slot.
 *
 * Undo, Redo, Snap and zoom live in the bottom-right strip, not here.
 */



/** One control in the dock: a tool it arms, or a verb it forwards to. */
type Entry =
  | { kind: "tool"; tool: DeskTool }
  | { kind: "verb"; label: string; icon: IconName; key?: string; attrs: string }
  | { kind: "file"; label: string; icon: IconName };

/** `lines`: the rows of the menu that start another kind of job, each with a thin line over it (SUITE-RULES, Long menus). */
type Group = { id: FlyoutName; title: string; faces: readonly Entry[]; menu: readonly Entry[]; lines?: readonly number[] };

const t = (tool: DeskTool): Entry => ({ kind: "tool", tool });
const floorPlan: Entry = { kind: "file", label: "Import plan or data", icon: "importIn" };
const picture: Entry = { kind: "verb", label: "Image", icon: "image", attrs: "data-place-picture" };
const block: Entry = { kind: "verb", label: "Block", icon: "block", get key() { return keyText("panel-stencil"); }, attrs: "data-focus-stencil" };
const notesFrame: Entry = { kind: "verb", label: "Keynotes frame", icon: "notes", key: "N", attrs: `data-forward="[data-add-notes]"` };
const marker: Entry = { kind: "verb", label: "Keynote", icon: "marker", key: MARKER_KEY, attrs: `data-forward="[data-place-marker]"` };
const calibrate: Entry = { kind: "verb", label: "Calibrate Drawing Scale", icon: "pageScale", attrs: `data-forward="[data-calibrate-start]"` };
const mapBackground: Entry = { kind: "verb", label: "Map background…", icon: "map", attrs: "data-map-open" };
const importSvg: Entry = { kind: "verb", label: "Import SVG…", icon: "file", attrs: "data-import-svg" };
const group: Entry = { kind: "verb", label: "Group", icon: "group", get key() { return keyText("group"); }, attrs: `data-forward="[data-group-pick]"` };
const ungroup: Entry = { kind: "verb", label: "Ungroup", icon: "ungroup", get key() { return keyText("ungroup"); }, attrs: `data-forward="[data-ungroup-pick]"` };

export const DOCK_GROUPS: readonly Group[] = [
  // Survey's five groups in its order (KAL-1001), each tool in one group only. A closed
  // group shows its lead: Pen, Rectangle, Text, Dimension, the plan.
  { id: "g-draw", title: "Draw", faces: [t("pen"), t("highlighter"), t("erase")], menu: [t("pen"), t("highlighter"), t("erase")] },
  { id: "g-shapes", title: "Shapes", faces: [t("rectangle"), t("circle"), t("line"), t("arrow")], menu: [t("rectangle"), t("circle"), t("polygon"), t("cloud"), t("polyline"), t("line"), t("arrow"), t("arc"), t("spline"), t("ttr"), t("ttt"), t("hatch")], lines: [7, 11] },
  { id: "g-text", title: "Text", faces: [t("text"), t("callout")], menu: [t("text"), t("callout")] },
  // Dimension prints on the drawing and Measure does not, so both stay.
  { id: "g-measure", title: "Measure", faces: [t("dimension"), t("measure"), calibrate], menu: [t("dimension"), t("measure"), calibrate] },
  { id: "g-insert", title: "Insert", faces: [t("stamp"), t("sticky"), picture, t("hyperlink")], menu: [t("stamp"), t("sticky"), picture, t("hyperlink"), floorPlan, mapBackground, importSvg, t("cropplan"), block, notesFrame, marker, t("view")], lines: [4, 8] },
  // Plot's own: what a plan is drawn with, then the edits.
  { id: "g-elements", title: "Elements", faces: [t("wall"), t("opening"), t("zone"), t("divider")], menu: [t("wall"), t("opening"), t("zone"), t("divider"), t("pathway"), t("matchline")], lines: [4] },
  { id: "g-modify", title: "Modify", faces: [t("move"), t("copy"), t("rotate"), t("mirror")], menu: [t("move"), t("copy"), t("stretch"), t("rotate"), t("scale"), t("mirror"), t("array"), t("polar"), t("patharray"), t("align"), t("offset")], lines: [6, 9] },
  { id: "g-edit", title: "Edit", faces: [t("trim"), t("fillet"), group, ungroup], menu: [t("trim"), t("extend"), t("lengthen"), t("fillet"), t("chamfer"), t("join"), t("explode"), t("break"), t("divide"), t("matchprop"), group, ungroup], lines: [5, 9] },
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
      <button type="button" class="menu-item" role="menuitem" data-microsoft-import="import">${icon("oneDrive")}<span>${importMicrosoftLabel}</span></button>`;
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
          <button type="button" class="dock-caret ${on ? "is-on" : ""}" data-flyout="${group.id}" aria-expanded="${open}" aria-haspopup="menu" ${tipAttrs(`More ${group.title} tools`)}><span class="dock-name">${group.title}</span>${icon("caret", 12)}</button>
          <div class="popover flyout dock-menu" role="menu" aria-label="${group.title}" ${open ? "" : "hidden"}>
            <p class="menu-group">${group.title}</p>
            ${group.menu.map((entry, at) => `${group.lines?.includes(at) ? '<div class="menu-rule" role="separator"></div>' : ""}${menuRowHtml(entry, armed)}`).join("")}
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
 * The last group: Saved tools (called Tool sets until KAL-1071), search, and the button that goes
 * between the full tool bar and one line. The full bar says each one's name beside its icon.
 */
function toolSetsDockHtml(armed: DeskTool): string {
  const open = chromeState().flyout === "g-sets";
  // Search sits under Saved tools at the far right (Isaiah, 2026-11-03), where it
  // opens its strip; Pan and Select took its place at the far left.
  return `
      <div class="dock-grp is-single" data-dock-group="g-sets">
        <div class="dock-grid is-single">
          <span class="dock-menu-anchor dock-sets-anchor">
            <button type="button" class="dock-btn" data-flyout="g-sets" aria-expanded="${open}" aria-haspopup="dialog" ${tipAttrs("Saved tools")}>${icon("bookmarkPlus")}<span class="dock-word">Saved tools</span></button>
            <div class="popover flyout dock-menu dock-sets pp" role="dialog" aria-label="Saved tools" ${open ? "" : "hidden"}>${toolSetsSectionHtml(armed)}</div>
          </span>
          <button type="button" class="dock-btn" data-open-command-line aria-pressed="${chromeState().commandLine.open}" ${tipAttrs("Find an action or Block", keyText("command-line"))}>${icon("command")}<span class="dock-word">Find</span></button>
        </div>
        <button type="button" class="dock-size" data-bars-toggle aria-disabled="${!barsHaveRoom()}" ${tipAttrs(barsButtonTip())}><span class="dock-name">One line</span>${icon("chevsUp", 12)}</button>
      </div>`;
}

/** V is a tool letter; the other two are chords in the one key table. */
const selectKey = (key: (typeof SELECT_MODES)[number]["key"]): string => (key === "V" ? toolKeyHint("select") ?? key : keyText(key));

export function renderDockHtml(input: { tool: DeskTool }): string {
  const armed = input.tool;
  const pan = TOOL_FACTS.pan;
  const how = SELECT_MODES.find((one) => one.mode === selectMode())!;
  const selectOpen = chromeState().flyout === "g-select";
  // Survey's navigation pair, its icons, names and keys: Pan over Rectangle Select. Holding Space pans with any tool.
  return `
    <div class="dock" role="toolbar" aria-label="Tools" data-dock>
      <div class="dock-grp is-single" data-dock-group="g-select">
        <div class="dock-grid is-single">
          <button type="button" class="dock-btn" data-desk-tool="pan" aria-pressed="${armed === "pan"}" ${tipAttrs(pan.label, toolKeyHint("pan"))}>${icon(pan.icon)}</button>
          <button type="button" class="dock-btn" data-desk-tool="select" aria-pressed="${armed === "select"}" ${tipAttrs(how.label, selectKey(how.key))}>${icon(how.mode === "box" ? "select" : how.icon)}</button>
        </div>
        <span class="dock-menu-anchor">
          <button type="button" class="dock-caret ${armed === "select" ? "is-on" : ""}" data-flyout="g-select" aria-expanded="${selectOpen}" aria-haspopup="menu" ${tipAttrs("More Select tools")}><span class="dock-name">Select</span>${icon("caret", 12)}</button>
          <div class="popover flyout dock-menu" role="menu" aria-label="Select" ${selectOpen ? "" : "hidden"}>
            <p class="menu-group">Select</p>
            ${SELECT_MODES.map((one) => `<button type="button" class="menu-item" role="menuitem" data-select-mode="${one.mode}" data-face aria-current="${armed === "select" && one.mode === how.mode}">${icon(one.icon)}<span>${one.label}</span><kbd>${selectKey(one.key)}</kbd></button>`).join("")}
          </div>
        </span>
      </div>
      ${DOCK_GROUPS.map((group) => `<span class="dock-sep" aria-hidden="true"></span>${groupHtml(group, armed)}`).join("")}
      <span class="dock-sep" aria-hidden="true"></span>
      ${toolSetsDockHtml(armed)}
    </div>`;
}

export function renderToolBarHtml(input: {
  tool: DeskTool;
  hasUnderlay: boolean;
  /** The Sheet has a Drawing Scale, so typed distances are real feet and inches. */
  /** Paper inches for each inch of the building, or null on a Sheet with no scale. */
  scale?: number | null;
  circle?: CircleConstruction;
  arc?: ArcConstruction;
  /** Title block mode dims the dock (edit-mode.css); the mode strip is up top. */
  focus?: DeskFocus;
}): string {
  const line = chromeState().commandLine;
  const command = line.open ? "" : renderCommandStackHtml({ tool: input.tool, circle: input.circle, arc: input.arc, scale: input.scale });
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
    ${proxyActionsHtml(input.hasUnderlay)}`;
}
