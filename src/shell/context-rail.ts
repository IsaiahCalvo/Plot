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
import { propsFold } from "./props-fold.ts";
import { nextIssueNumber } from "../document/revision-actions.ts";

/**
 * Rayon's right panel, measured: 264px, a 1px `#f0f0f0` line on its left. Plot's is docked beside a
 * strip of icons at the right edge and opens and shuts from it, as Survey's and Walkthru's right rails
 * do (props-fold.ts). Its header carries the Project name and Collapse; the save state, Share, Issue
 * and your picture sit at the right end of the tab strip (headActionsHtml). Under the header, the
 * properties of whatever is selected (W3's). The bottom-right strip (Undo, Redo, Snap and the
 * scale/zoom menu) is written here, so the phone's drawer keeps it, and floats beside the tool bar
 * on a desk (chrome.css).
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
 * The panel's own button on the name's line: Collapse, as Walkthru's side panels have a close button in
 * their head. The strip at the right edge opens it again (props-fold.ts). The phone hides it.
 */
export function propsPanelButtonsHtml(): string {
  return `<div class="props-head-panel">
        <button type="button" class="icon-btn props-menu-btn" data-props-collapse ${tipAttrs("Collapse panel", null, "bottom")}>${icon("panelRight")}</button>
      </div>`;
}

/**
 * The strip of icons that always shows at the right edge, Survey's and Walkthru's right rail: its
 * Properties button opens and closes the panel beside it.
 */
export function rightStripHtml(open: boolean = propsFold.get().open): string {
  const words = open ? "Hide properties" : "Show properties";
  return `<nav class="right-strip" aria-label="Side panel">
        <button type="button" class="rail-btn" data-props-toggle aria-pressed="${open}" ${tipAttrs(words, null, "left")}>${icon("panelRight", 18)}</button>
      </nav>`;
}

/**
 * Issue names the revision that goes out next (Plot audit, Dec 7: the "Revision 0 is out" card said the
 * same as this button, so the card went and the button says which revision it makes).
 */
export function issueButtonHtml(document: PlotDocument, busy: boolean): string {
  // Nothing to Issue until there is a Sheet.
  const empty = allSheets(document).length === 0;
  // A revision added by hand waits for this Issue: it goes out next, and the one before it went out last, as the
  // Issue box says (print-issue-record.ts recordDefaults).
  const issues = document.issues ?? [];
  const waiting = issues.at(-1)?.pending ? issues.at(-1) : undefined;
  const next = waiting ? waiting.number : nextIssueNumber(document);
  const last = issues.at(waiting ? -2 : -1)?.number;
  const tip = empty ? "Add a Page to Issue" : last !== undefined ? `Revision ${last} went out. Issue checks the set, then makes revision ${next}.` : `Issue checks the set, then makes revision ${next}.`;
  return `<button type="button" class="p-btn is-primary props-issue" id="print-set" ${busy || empty ? "disabled" : ""} data-tip="${escapeAttr(tip)}" data-tip-key="${keyText("issue")}" data-tip-side="bottom"><span class="props-issue-words">Issue Revision ${escapeAttr(next)}</span></button>`;
}

/**
 * Share (with Export in it), Issue and your picture, the save state a dot on your picture (owner
 * 2026-12-08: no separate save chip in any app; the dot on the picture carries it, as Survey's). They sit at the right end of the
 * tab strip across the top (open-tabs.ts), as Survey keeps Export and the account at the top right, so
 * they show with the panel open or shut. On the phone, the panel's drawer carries them (bind-chrome.ts
 * moves this block there).
 */
export function headActionsHtml(input: { document: PlotDocument; busy: boolean }): string {
  return `<div class="head-actions" data-head-actions>
        ${slot("head-share", headShareHtml(undefined, input.busy))}
        ${issueButtonHtml(input.document, input.busy)}
        <span class="head-face">${slot("head-account", headAccountHtml())}${renderSaveStateHtml()}</span>
      </div>`;
}

export function renderPropsHeaderHtml(input: { document: PlotDocument; busy: boolean; openFile?: string | null }): string {
  const name = input.document.project.name;
  const file = otherFileName(name, input.openFile);
  const tip = file ? `${name} · open file ${file} · click for the Project settings` : `${name} · click for the Project settings`;
  // The name and Collapse. The phone puts the head actions on a second line (data-head-actions-phone).
  return `
    <header class="props-head">
      <div class="props-head-top">
        <button type="button" class="project-name${file ? " has-file" : ""}" data-rail-window="project" aria-haspopup="dialog" ${tipAttrs(tip, null, "bottom")}><span>${escapeAttr(name)}</span>${file ? `<span class="project-file" data-open-file>${escapeAttr(file)}</span>` : ""}</button>
        ${propsPanelButtonsHtml()}
      </div>
      <div class="props-head-actions" data-head-actions-phone></div>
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
    </aside>
    ${rightStripHtml()}`;
}
