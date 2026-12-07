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

/**
 * Rayon's right panel, measured: 264px, always open, a 1px `#f0f0f0` line on
 * its left. A 48px header (padding 0 8, gap 6) carries the Project name, the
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

export function renderPropsHeaderHtml(input: { document: PlotDocument; busy: boolean; openFile?: string | null }): string {
  const name = input.document.project.name;
  const file = otherFileName(name, input.openFile);
  const tip = file ? `${name} · open file ${file} · click for the Project settings` : `${name} · click for the Project settings`;
  // Nothing to Issue until there is a Sheet.
  const empty = allSheets(input.document).length === 0;
  return `
    <header class="props-head">
      <button type="button" class="project-name${file ? " has-file" : ""}" data-rail-window="project" aria-haspopup="dialog" ${tipAttrs(tip, null, "bottom")}><span>${escapeAttr(name)}</span>${file ? `<span class="project-file" data-open-file>${escapeAttr(file)}</span>` : ""}</button>
      <div class="props-head-actions">
        ${renderSaveStateHtml()}
        <button type="button" class="props-expand" data-props-expand aria-expanded="true" aria-label="Show or fold the properties" data-tip="Properties" data-tip-side="bottom"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
        ${slot("head-share", headShareHtml(undefined, input.busy))}
        <button type="button" class="p-btn is-primary" id="print-set" ${input.busy || empty ? "disabled" : ""} data-tip="${empty ? "Add a Page to Issue" : "Issue a PDF of this set"}" data-tip-key="${keyText("issue")}" data-tip-side="bottom">Issue Revision</button>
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
