import { commandPrompt, currentDrawSession, type DeskTool } from "../sheet/draw-ui.ts";
import { chromeState, rememberToolFace } from "./chrome-state.ts";
import { icon } from "./icons.ts";
import { historyFacts } from "./contracts.ts";
import { renderZoomControlHtml } from "./zoom-control.ts";
import { FAMILY_LABEL, SPLIT_FAMILIES, TOOL_FACTS, toolTitle, type SplitFamily } from "./tool-labels.ts";
import { statusFacts } from "./contracts.ts";

/**
 * §2.3 — the 48px tool bar. Every tool is visible: History, Select, four draw
 * split buttons, Place, Modify, then Snap and the zoom stepper hard right.
 *
 * This closes CH-1 and CH-2: version 1 hid twelve draw tools behind a `Draw`
 * popover and six unrelated verbs behind `More`. There is no `More` here, and
 * no button in this bar opens a menu of unrelated verbs — a split button's
 * flyout lists one family and nothing else.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function toolButton(tool: DeskTool, armed: DeskTool, extraClass = ""): string {
  const facts = TOOL_FACTS[tool];
  const on = armed === tool;
  return `<button type="button" class="tool ${extraClass}" data-desk-tool="${tool}" aria-pressed="${on}" aria-label="${escapeAttr(facts.label)}" title="${escapeAttr(toolTitle(tool))}">${icon(facts.icon)}</button>`;
}

/** A 44 × 32 split button: a 32px face for the last-used tool, a 12px chevron. */
function splitButton(family: SplitFamily, face: DeskTool, armed: DeskTool): string {
  const members = SPLIT_FAMILIES[family];
  const on = (members as readonly DeskTool[]).includes(armed);
  const names = members.map((tool) => TOOL_FACTS[tool].label).join(", ");
  const open = chromeState().flyout === family;
  const rows = members
    .map((tool) => {
      const facts = TOOL_FACTS[tool];
      return `<button type="button" class="menu-item" role="menuitem" data-desk-tool="${tool}" data-face="${family}" aria-current="${armed === tool}">${icon(facts.icon)}<span>${facts.label}</span>${facts.key ? `<kbd>${facts.key}</kbd>` : ""}</button>`;
    })
    .join("");
  return `
    <span class="split ${on ? "is-on" : ""}" data-split="${family}">
      ${toolButton(face, armed, "split-face")}
      <button type="button" class="chev" data-flyout="${family}" aria-expanded="${open}" aria-label="${escapeAttr(FAMILY_LABEL[family])}" title="${escapeAttr(names)}">${icon("chev", 10)}</button>
      <div class="popover flyout" role="menu" aria-label="${escapeAttr(FAMILY_LABEL[family])}" ${open ? "" : "hidden"}>${rows}</div>
    </span>`;
}

function historyGroup(): string {
  const facts = historyFacts.peek();
  const canUndo = facts?.canUndo() ?? false;
  const canRedo = facts?.canRedo() ?? false;
  const undoWhy = canUndo ? `Undo ${facts?.undoLabel() ?? ""} — Ctrl+Z` : "Nothing to undo yet";
  const redoWhy = canRedo ? `Redo ${facts?.redoLabel() ?? ""} — Ctrl+Shift+Z` : "Nothing to redo — undo something first";
  return `
    <div class="grp">
      <button type="button" class="tool" data-history="undo" ${canUndo ? "" : "disabled"} aria-label="Undo" title="${escapeAttr(undoWhy)}">${icon("undo")}</button>
      <button type="button" class="tool" data-history="redo" ${canRedo ? "" : "disabled"} aria-label="Redo" title="${escapeAttr(redoWhy)}">${icon("redo")}</button>
    </div>`;
}

function placeGroup(armed: DeskTool, hasUnderlay: boolean): string {
  const open = chromeState().flyout === "modify";
  return `
    <div class="grp">
      <span class="split" data-split="underlay">
        <label class="tool tool-text" aria-label="Place floor plan" title="Place a floor-plan PDF or image in the Viewport">${icon("image")}<span>Floor plan</span>
          <input type="file" class="sr-file" data-underlay-file accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/bmp,.png,.jpg,.jpeg,.gif,.webp,.bmp" />
        </label>
        <button type="button" class="chev" data-flyout="underlay" aria-expanded="${chromeState().flyout === "underlay"}" aria-label="Underlay actions" title="Place floor plan, Calibrate Drawing Scale">${icon("chev", 10)}</button>
        <div class="popover flyout" role="menu" aria-label="Underlay actions" ${chromeState().flyout === "underlay" ? "" : "hidden"}>
          <label class="menu-item">${icon("image")}<span>${hasUnderlay ? "Replace floor plan…" : "Place floor plan…"}</span>
            <input type="file" class="sr-file" data-underlay-file accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/bmp,.png,.jpg,.jpeg,.gif,.webp,.bmp" />
          </label>
          <button type="button" class="menu-item" role="menuitem" data-forward="[data-calibrate-start]" ${hasUnderlay ? "" : "disabled"} title="${hasUnderlay ? "Pick two points on the Underlay" : "Place an Underlay before you set the Drawing Scale"}">${icon("ruler")}<span>Calibrate Drawing Scale</span></button>
        </div>
      </span>
      <button type="button" class="tool" data-focus-stencil aria-label="Place Block" title="Place a Block — focuses the Stencil search (/)">${icon("block")}</button>
      <button type="button" class="tool" data-forward="[data-add-notes]" aria-label="Notes frame" title="Notes frame — N">${icon("notes")}</button>
      <button type="button" class="tool" data-forward="[data-place-marker]" aria-label="Marker" title="Marker — M">${icon("marker")}</button>
      ${toolButton("view", armed)}
    </div>
    <div class="rule"></div>
    <div class="grp" data-modify-group>
      ${toolButton("erase", armed)}
      ${toolButton("trim", armed)}
      ${toolButton("offset", armed)}
      ${toolButton("fillet", armed)}
      ${toolButton("chamfer", armed)}
      ${toolButton("rotate", armed)}
      ${toolButton("move", armed)}
      ${toolButton("copy", armed)}
      ${toolButton("scale", armed)}
      ${toolButton("mirror", armed)}
      ${toolButton("array", armed)}
      <button type="button" class="tool" data-forward="[data-group-pick]" aria-label="Group" title="Group — Ctrl+G">${icon("group")}</button>
      <button type="button" class="tool" data-forward="[data-ungroup-pick]" aria-label="Ungroup" title="Ungroup — Ctrl+Shift+G">${icon("ungroup")}</button>
    </div>
    <span class="split modify-split" data-split="modify">
      <button type="button" class="tool" data-flyout="modify" aria-expanded="${open}" aria-label="Modify" title="Erase, Trim, Group, Ungroup">${icon("eraser")}</button>
      <button type="button" class="chev" data-flyout="modify" aria-expanded="${open}" aria-label="Modify tools" title="Erase, Trim, Group, Ungroup">${icon("chev", 10)}</button>
      <div class="popover flyout" role="menu" aria-label="Modify tools" ${open ? "" : "hidden"}>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="erase">${icon("eraser")}<span>Erase</span><kbd>E</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="trim">${icon("trim")}<span>Trim</span><kbd>X</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="offset">${icon("offset")}<span>Offset</span><kbd>O</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="fillet">${icon("fillet")}<span>Fillet</span><kbd>F</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="chamfer">${icon("chamfer")}<span>Chamfer</span></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="rotate">${icon("rotate")}<span>Rotate</span></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="move">${icon("move")}<span>Move</span></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="copy">${icon("copy")}<span>Copy</span></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="scale">${icon("scale")}<span>Scale</span></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="mirror">${icon("mirror")}<span>Mirror</span></button>
        <button type="button" class="menu-item" role="menuitem" data-desk-tool="array">${icon("array")}<span>Array</span></button>
        <button type="button" class="menu-item" role="menuitem" data-forward="[data-group-pick]">${icon("group")}<span>Group</span><kbd>Ctrl+G</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-forward="[data-ungroup-pick]">${icon("ungroup")}<span>Ungroup</span></button>
      </div>
    </span>`;
}

/**
 * The one true address of each verb `main.ts` and `desk.ts` already bind by a
 * single selector. Visible controls carry `data-forward` and click these, so a
 * verb can sit at the three addresses §3 asks for without being bound twice.
 */
function proxyActionsHtml(hasUnderlay: boolean): string {
  return `
    <div class="chrome-proxies" aria-hidden="true">
      <input type="file" tabindex="-1" data-underlay-file accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/bmp,.png,.jpg,.jpeg,.gif,.webp,.bmp" />
      <button type="button" tabindex="-1" data-calibrate-start ${hasUnderlay ? "" : "disabled"}>Calibrate Drawing Scale</button>
      <button type="button" tabindex="-1" data-add-notes>Notes frame</button>
      <button type="button" tabindex="-1" data-place-marker>Marker</button>
      <button type="button" tabindex="-1" data-group-pick>Group</button>
      <button type="button" tabindex="-1" data-ungroup-pick>Ungroup</button>
      <button type="button" tabindex="-1" data-delete-selected>Delete</button>
    </div>`;
}

function commandBarHtml(tool: DeskTool): string {
  const pending = currentDrawSession()?.points.length ?? 0;
  const prompt = commandPrompt(tool, pending);
  if (!prompt) {
    return "";
  }
  const words = prompt.split(" ");
  const last = words.pop() ?? "";
  const head = words.join(" ");
  const facts = TOOL_FACTS[tool];
  const span = tool === "line" || tool === "wall" || tool === "arrow";
  const numberLabel = tool === "fillet" ? "Radius" : tool === "rotate" ? "Angle" : tool === "scale" ? "Factor" : tool === "array" ? "Count" : "Distance";
  const numberHolder = tool === "rotate" ? "90" : tool === "scale" ? "2" : tool === "array" ? "3" : "0.25";
  const numberField =
    tool === "fillet" || tool === "chamfer" || tool === "rotate" || tool === "scale" || tool === "array"
      ? `<span class="command-fields" data-command-fields hidden><label class="command-field"><span data-command-number-label>${numberLabel}</span> <input data-command-number inputmode="decimal" placeholder="${numberHolder}" /></label></span>`
      : "";
  const fields = span
    ? `<span class="command-fields" data-command-fields ${pending > 0 ? "" : "hidden"}><label class="command-field">Distance <input data-command-distance inputmode="decimal" /></label><label class="command-field">Angle <input data-command-angle inputmode="decimal" /></label></span>`
    : numberField;
  return `<div class="command-bar" data-command-bar><span class="command-mark">${icon(facts.icon)}</span><span class="command-prompt" data-command-prompt>${escapeAttr(head)} <strong>${escapeAttr(last)}</strong></span>${fields}<button type="button" class="command-done" data-command-done>Done</button></div>`;
}

export function paintCommandPrompt(root: ParentNode, tool: DeskTool, pending: number): void {
  const prompt = root.querySelector<HTMLElement>("[data-command-prompt]");
  if (!prompt) {
    return;
  }
  const text = commandPrompt(tool, pending);
  const words = text.split(" ");
  const last = words.pop() ?? "";
  prompt.textContent = "";
  prompt.append(document.createTextNode(`${words.join(" ")} `));
  const strong = document.createElement("strong");
  strong.textContent = last;
  prompt.append(strong);
  const fields = root.querySelector<HTMLElement>("[data-command-fields]");
  if (fields) {
    const number = root.querySelector("[data-command-number]");
    fields.hidden = number ? pending < 2 : pending < 1;
  }
  const label = root.querySelector("[data-command-number-label]");
  if (label) {
    label.textContent = tool === "fillet" ? "Radius" : tool === "rotate" ? "Angle" : tool === "scale" ? "Factor" : tool === "array" ? "Count" : "Distance";
  }
}

export function renderToolBarHtml(input: { tool: DeskTool; hasUnderlay: boolean }): string {
  rememberToolFace(input.tool);
  const armed = input.tool;
  const local = chromeState();
  const snapOn = statusFacts.get().snapOn;
  return `
    <div class="dock">
    ${commandBarHtml(armed)}
    <div class="tool-bar" role="toolbar" aria-label="Tools">
      ${historyGroup()}
      <div class="rule"></div>
      <div class="grp">
        ${toolButton("select", armed)}
        <button type="button" class="tool" data-lasso aria-pressed="false" aria-label="Lasso" title="Lasso — hold Alt and drag on the Sheet to pick a freeform region">${icon("lasso")}</button>
      </div>
      <div class="rule"></div>
      <div class="grp">
        ${splitButton("line", local.lineFace, armed)}
        ${splitButton("shape", local.shapeFace, armed)}
        ${splitButton("ink", local.inkFace, armed)}
        ${splitButton("text", local.textFace, armed)}
      </div>
      <div class="rule"></div>
      ${placeGroup(armed, input.hasUnderlay)}
      <div class="spacer"></div>
      <button type="button" class="tool" data-snap-toggle aria-pressed="${snapOn}" aria-label="Snap" title="Snap ${snapOn ? "on" : "off"} · hold Shift to constrain to 15°">${icon("magnet")}</button>
      ${renderZoomControlHtml()}
      ${proxyActionsHtml(input.hasUnderlay)}
    </div>
    </div>`;
}
