import { renderDeskRegionHtml, type DeskRenderInput } from "../sheet/desk.ts";
import { renderFrameHtml } from "./layout.ts";
import { renderIconSpriteHtml } from "./icons.ts";
import { renderSheetTabsHtml } from "./title-bar.ts";
import { renderToolBarHtml } from "./tool-bar.ts";
import { renderContextRailHtml } from "./context-rail.ts";
import { renderLeftSideHtml } from "./left-panel.ts";
import { noteFromToastHtml, renderCanvasReadoutHtml, renderToastHtml } from "./status-strip.ts";
import { chromeState, setChromeState } from "./chrome-state.ts";
import {
  renderPhoneBottomBarHtml,
  renderPhoneChipHtml,
  renderPhoneFileDrawerHtml,
  renderPhoneToolsHtml,
} from "./phone-bar.ts";
import type { Sheet } from "../document/sheet.ts";
import type { PlotDocument } from "../document/model.ts";

/**
 * W1 owns this file. It is the only place that decides what goes in which region
 * of the frame, so restyling the chrome never edits the desk, the drawing tools
 * or the title block.
 *
 * `main.ts` hands the Stencil in as `stencilHtml` and it is painted straight
 * into the left panel, so nothing moves an element after the paint.
 */

/** A Sheet with nothing on it yet: no Devices, no Shapes. */
function isFreshSheet(document: PlotDocument, sheet: Sheet): boolean {
  const devices = document.devices.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
  return !devices && sheet.shapes.length === 0;
}

/**
 * The left panel starts closed, as Rayon's does, except that a new, empty
 * Sheet opens the Stencil once: that Sheet's first job is Devices.
 */
function autoOpenStencil(document: PlotDocument, sheet: Sheet | null): void {
  const state = chromeState();
  if (!sheet || state.autoOpenedFor === sheet.id) {
    return;
  }
  setChromeState({ autoOpenedFor: sheet.id });
  if (isFreshSheet(document, sheet) && state.leftPanel === null) {
    setChromeState({ leftPanel: "stencil", lastLeftPanel: "stencil" });
  }
}

export function renderAppFrameHtml(input: DeskRenderInput & { stencilHtml?: string }): string {
  const sheet = input.sheet ?? null;
  const busy = input.busy ?? false;
  const tool = input.tool ?? "select";
  autoOpenStencil(input.document, sheet);
  return renderFrameHtml({
    "left-rail": `${renderIconSpriteHtml()}${renderLeftSideHtml({
      document: input.document,
      sheet,
      busy,
      stencilHtml: input.stencilHtml ?? "",
      fileHtml: input.fileHtml ?? "",
      fileOpen: Boolean(input.chrome?.file),
      pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
      pendingMarkerPuff: input.pendingMarkerPuff ?? false,
    })}`,
    "canvas-top": `${renderSheetTabsHtml({ document: input.document, selectedSheetId: sheet?.id ?? null, busy })}
      ${renderPhoneChipHtml(sheet)}
      ${renderToastHtml(noteFromToastHtml(input.toast))}
      ${renderCanvasReadoutHtml()}`,
    desk: renderDeskRegionHtml(input),
    "tool-bar": `${renderToolBarHtml({
      tool,
      hasUnderlay: Boolean(sheet?.viewport.underlay),
      circle: input.circleConstruction,
      arc: input.arcConstruction,
    })}${renderPhoneToolsHtml(tool)}`,
    "right-rail": renderContextRailHtml({
      document: input.document,
      sheet,
      tool,
      busy,
      pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
      pendingMarkerPuff: input.pendingMarkerPuff ?? false,
    }),
    phone: `${renderPhoneBottomBarHtml()}${renderPhoneFileDrawerHtml({ document: input.document })}`,
  });
}
