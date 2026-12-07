import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { allSheets, drawingScaleLabel } from "../document/sheet.ts";
import { pageScaleOf } from "../document/scale.ts";
import { renderSelectionSectionHtml } from "./selection-panel.ts";
import { renderSaveStateHtml } from "./title-bar.ts";
import { renderBottomStripHtml } from "./zoom-control.ts";
import { phonePaneTabsHtml } from "./left-panel.ts";
import { statusFacts } from "./contracts.ts";
import { tipAttrs } from "./tooltip.ts";
import { slot } from "./paint-slots.ts";
import { projectWindowHtml } from "./project-window.ts";
import { keyText } from "./keymap.ts";
import { otherFileName } from "./open-file-name.ts";
import { headAccountHtml, headShareHtml } from "./head-menus.ts";
import { settingsWindowHtml } from "./settings-window.ts";
import { icon } from "./icons.ts";
import { propsFold, type PropsFold } from "./props-fold.ts";
import { nextIssueNumber } from "../document/revision-actions.ts";

/**
 * Rayon's right panel, measured: 264px, a 1px `#f0f0f0` line on its left. Plot's
 * docks only when pinned; otherwise it floats and folds to its header with nothing
 * picked, as Survey's does (props-fold.ts). A 48px header (padding 0 8, gap 6) carries the Project name, the
 * save state and the one blue button, which in Plot is Issue. Share sits left
 * of Issue and your picture at the right end, as in Rayon, Survey and
 * Walkthru (head-menus.ts). Under it, the
 * properties of whatever is selected (W3's), and at its foot the bottom-right
 * strip: Undo, Redo, Snap and the scale/zoom menu.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type RailInput = {
  document: PlotDocument;
  sheet: Sheet | null | undefined;
  tool: string;
  busy?: boolean;
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
  /** The open .plt's file name. */
  openFile?: string | null;
};

/**
 * The floating panel's own buttons, on the name's line, as Survey's panel header has them: Expand menu
 * while it is folded, Collapse menu while it shows (one of the two shows, by the frame's class), and the
 * pin that docks it (props-fold.ts). The phone shows the panel as a drawer and hides them.
 */
export function propsPanelButtonsHtml(fold: PropsFold = propsFold.get()): string {
  const pin = fold.pinned ? "Unpin side panel" : "Pin to side panel";
  return `<div class="props-head-panel">
        <button type="button" class="icon-btn props-menu-btn" data-props-expand-menu aria-label="Expand menu" ${tipAttrs("Expand menu", null, "bottom")}>${icon("expandMenu")}</button>
        <button type="button" class="icon-btn props-menu-btn" data-props-collapse aria-label="Collapse menu" ${tipAttrs("Collapse menu", null, "bottom")}>${icon("panelRight")}</button>
        <button type="button" class="icon-btn props-menu-btn props-pin" data-props-pin aria-pressed="${fold.pinned}" aria-label="${pin}" ${tipAttrs(pin, null, "bottom")}>${icon("pin")}</button>
      </div>`;
}

/**
 * Issue names the revision that goes out next (Plot audit, Dec 7: the "Revision 0 is out" card said the
 * same as this button, so the card went and the button says which revision it makes).
 */
export function issueButtonHtml(document: PlotDocument, busy: boolean): string {
  // Nothing to Issue until there is a Sheet.
  const empty = allSheets(document).length === 0;
  const next = nextIssueNumber(document);
  const last = document.issues?.at(-1)?.number;
  const tip = empty ? "Add a Page to Issue" : last !== undefined ? `Revision ${last} went out. Issue checks the set, then makes revision ${next}.` : `Issue checks the set, then makes revision ${next}.`;
  return `<button type="button" class="p-btn is-primary props-issue" id="print-set" ${busy || empty ? "disabled" : ""} data-tip="${escapeAttr(tip)}" data-tip-key="${keyText("issue")}" data-tip-side="bottom"><span class="props-issue-words">Issue Revision ${escapeAttr(next)}</span></button>`;
}

export function renderPropsHeaderHtml(input: { document: PlotDocument; busy: boolean; openFile?: string | null }): string {
  const name = input.document.project.name;
  const file = otherFileName(name, input.openFile);
  const tip = file ? `${name} · open file ${file} · click for the Project settings` : `${name} · click for the Project settings`;
  // Two lines: the name and the panel's own buttons, then the save state, Share (with Export in it),
  // Issue and your picture. Seven controls on one 264px line cut Issue off at 1440 wide (Plot audit).
  return `
    <header class="props-head">
      <div class="props-head-top">
        <button type="button" class="project-name${file ? " has-file" : ""}" data-rail-window="project" aria-haspopup="dialog" ${tipAttrs(tip, null, "bottom")}><span>${escapeAttr(name)}</span>${file ? `<span class="project-file" data-open-file>${escapeAttr(file)}</span>` : ""}</button>
        ${propsPanelButtonsHtml()}
      </div>
      <div class="props-head-actions">
        ${renderSaveStateHtml()}
        ${slot("head-share", headShareHtml(undefined, input.busy))}
        ${issueButtonHtml(input.document, input.busy)}
        ${slot("head-account", headAccountHtml())}
      </div>
    </header>`;
}

export function renderContextRailHtml(input: RailInput): string {
  const sheet = input.sheet ?? null;
  const scale = sheet ? (statusFacts.get().scaleLabel !== "None" ? statusFacts.get().scaleLabel : drawingScaleLabel(sheet, input.document?.printPaper === "ansiB" ? "half" : "arch-d")) : "None";
  return `
    <aside class="props-panel" aria-label="Properties">
      ${renderPropsHeaderHtml({ document: input.document, busy: input.busy ?? false, openFile: input.openFile ?? null })}
      <span class="phone-grab" aria-hidden="true"></span>
      ${phonePaneTabsHtml()}
      <div class="props-body" data-props-body>
        ${slot("props", renderSelectionSectionHtml({ document: input.document, sheet, tool: input.tool }))}
      </div>
      ${slot("project-window", projectWindowHtml(input.document))}
      ${slot("settings-window", settingsWindowHtml())}
      ${renderBottomStripHtml({ scaleLabel: scale, hasUnderlay: Boolean(sheet?.viewport.underlay), pageScaled: Boolean(sheet?.viewport.underlay && pageScaleOf(sheet.viewport.underlay)), ...(sheet?.kind === "plan" && !sheet.viewport.underlay ? { plainScale: { current: sheet.viewport.drawingScale } } : {}) })}
    </aside>`;
}
