import type { PlotDocument, Sheet } from "../document/model.ts";
import type { ArcConstruction, CircleConstruction, StrokeStyle } from "../document/shapes.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { pageScaleOf } from "../document/scale.ts";
import { calibrateSessionFor } from "../sheet/calibrate-ui.ts";
import { calibrateFormHtml } from "../sheet/calibrate-form.ts";
import {
  renderDeskHudHtml,
  renderScheduleMenuHtml,
  renderSheetPickerHtml,
  type ChromeOpen,
} from "../sheet/chrome-ui.ts";
import { renderDrawToolsHtml, type DeskTool } from "../sheet/draw-ui.ts";
import { renderLayersPanelHtml } from "../sheet/layers-panel.ts";
import { renderNotesToolsHtml } from "../sheet/notes.ts";
import { renderDeskToolsHtml, renderOverflowDeskToolsHtml, selectionIsGrouped, selectionLabel } from "../sheet/select-ui.ts";

/**
 * Version 1's chrome, moved verbatim out of `src/sheet/desk.ts` so that W1 owns
 * every framing surface and W2 owns the desk. Nothing here is version 2 yet:
 * these are the dark HUD pill and the bottom underlay strip the audit names in
 * CH-1, CH-5 and CH-7, kept working while the real title bar, tool bar, rails
 * and status strip are built around them.
 *
 * W1 deletes this file. Until then it is the content of the title-bar and
 * status-strip regions in `layout.ts`.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderLegacyToolPillHtml(input: {
  document: PlotDocument;
  sheet: Sheet;
  tool: DeskTool;
  selection: PlotDocument["selection"];
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
  circleConstruction: CircleConstruction;
  arcConstruction: ArcConstruction;
  stroke: StrokeStyle;
  chrome: ChromeOpen;
  newSheetFloor: number;
  busy: boolean;
  fileHtml: string;
  toast?: string;
}): string {
  return renderDeskHudHtml({
    hasProject: true,
    stencilOpen: input.chrome.stencil,
    selectHtml: renderDeskToolsHtml({
      tool: input.tool,
      selectedLabel: selectionLabel(input.document),
      grouped: selectionIsGrouped(input.document),
      circle: input.circleConstruction,
      arc: input.arcConstruction,
      stroke: input.stroke,
      drawMenuOpen: input.chrome.draw,
    }),
    drawHtml: renderDrawToolsHtml({
      tool: input.tool,
      circle: input.circleConstruction,
      arc: input.arcConstruction,
      stroke: input.stroke,
      menuOpen: input.chrome.draw,
    }),
    notesHtml: renderNotesToolsHtml({
      sheet: input.sheet,
      selection: input.selection,
      pendingMarkerNoteId: input.pendingMarkerNoteId,
      pendingMarkerPuff: input.pendingMarkerPuff,
      menuOpen: input.chrome.notes,
    }),
    layersHtml: renderLayersPanelHtml({ document: input.document, sheet: input.sheet, open: input.chrome.layers }),
    sheetsHtml: renderSheetPickerHtml({
      document: input.document,
      selectedSheetId: input.sheet.id,
      open: input.chrome.sheets,
      newSheetFloor: input.newSheetFloor,
      busy: input.busy,
    }),
    fileHtml: input.fileHtml,
    overflowHtml: `${renderScheduleMenuHtml({ scheduleView: input.document.scheduleView, open: input.chrome.schedules })}
      ${renderOverflowDeskToolsHtml({
        tool: input.tool,
        selectedLabel: selectionLabel(input.document),
        grouped: selectionIsGrouped(input.document),
      })}
      <label class="floor-field">Floor
        <input data-building-floor type="number" min="1" step="1" inputmode="numeric" value="${input.sheet.buildingFloor}" />
      </label>
      <button type="button" class="secondary" data-duplicate-sheet ${isPatchingSheet(input.sheet) ? "disabled" : ""}>Duplicate</button>
      ${
        selectionLabel(input.document)
          ? `<div class="device-tools">
              <button type="button" data-delete-selected>Delete</button>
            </div>`
          : ""
      }`,
    moreOpen: input.chrome.more,
    morePressed: input.tool === "erase" || input.tool === "trim",
    toast: input.toast,
  });
}

export function renderLegacyViewportToolsHtml(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  const label = underlay
    ? underlay.source.kind === "pdf"
      ? `${underlay.source.fileName} · page ${underlay.source.page} of ${underlay.source.pageCount}`
      : underlay.source.fileName
    : "Drop a PDF or image into the Viewport, or choose a file";
  const session = calibrateSessionFor(sheet.id);
  const scale = underlay ? pageScaleOf(underlay) : null;
  const scaleChip =
    underlay && (scale?.label || sheet.viewport.drawingScale)
      ? `<p class="scale-chip" data-scale-chip>${escapeAttr(scale?.label ?? sheet.viewport.drawingScale ?? "None")}</p>`
      : `<p class="scale-chip is-none" data-scale-chip>Drawing Scale · None</p>`;
  return `
    <div class="viewport-tools">
      <label class="underlay-file">
        <input type="file" accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/bmp,.png,.jpg,.jpeg,.gif,.webp,.bmp" data-underlay-file />
        <span>${underlay ? "Replace Underlay" : "Place Underlay"}</span>
      </label>
      <button type="button" class="secondary" data-calibrate-start ${underlay ? "" : "disabled"} title="${underlay ? "Pick two points on the Underlay" : "Place an Underlay before you set Drawing Scale"}">Calibrate Drawing Scale</button>
      <p class="underlay-file-label" data-underlay-label>${escapeAttr(label)}</p>
      ${scaleChip}
      ${session ? calibrateFormHtml(sheet, session) : ""}
    </div>`;
}

/** The bottom-left sentence per tool. Version 2 replaces it with §2.7. */
export function renderLegacyDeskHintHtml(hint: string): string {
  return `<p class="desk-hint">${escapeAttr(hint)}</p>`;
}
