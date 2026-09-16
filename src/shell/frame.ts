import { CHROME_CLOSED, renderDeskHudHtml, renderScheduleMenuHtml, renderSheetPickerHtml, renderSheetTabsHtml } from "../sheet/chrome-ui.ts";
import { deskHintFor, renderDeskRegionHtml, type DeskRenderInput } from "../sheet/desk.ts";
import { defaultStroke } from "../document/shapes.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { renderFrameHtml } from "./layout.ts";
import { renderLegacyDeskHintHtml, renderLegacyToolPillHtml, renderLegacyViewportToolsHtml } from "./legacy-chrome.ts";

/**
 * W1 owns this file. It is the only place that decides what goes in which region
 * of the frame, so restyling the chrome never edits the desk, the drawing tools
 * or the title block.
 *
 * Today it fills two regions with version 1's chrome — the dark tool pill and the
 * bottom Underlay strip — and leaves the tool bar, the rails and the status strip
 * empty. W1 fills those four, moves the sheet tabs up into the title bar per
 * §2.2, and then deletes `legacy-chrome.ts`.
 */
export function renderAppFrameHtml(input: DeskRenderInput): string {
  const chrome = input.chrome ?? CHROME_CLOSED;
  const sheet = input.sheet;

  if (!sheet) {
    return renderFrameHtml({
      "title-bar": renderDeskHudHtml({
        hasProject: true,
        stencilOpen: chrome.stencil,
        sheetsHtml: renderSheetPickerHtml({
          document: input.document,
          selectedSheetId: null,
          open: chrome.sheets,
          newSheetFloor: input.newSheetFloor ?? 1,
          busy: input.busy ?? false,
        }),
        fileHtml: input.fileHtml ?? "",
        overflowHtml: renderScheduleMenuHtml({ scheduleView: input.document.scheduleView, open: chrome.schedules }),
        moreOpen: chrome.more,
        toast: input.toast,
      }),
      desk: renderDeskRegionHtml(input),
      "status-strip": renderSheetTabsHtml({
        document: input.document,
        selectedSheetId: null,
        busy: input.busy ?? false,
      }),
    });
  }

  const tool = input.tool ?? "select";
  const titleBar = renderLegacyToolPillHtml({
    document: input.document,
    sheet,
    tool,
    selection: input.document.selection,
    pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
    pendingMarkerPuff: input.pendingMarkerPuff ?? false,
    circleConstruction: input.circleConstruction ?? "radius",
    arcConstruction: input.arcConstruction ?? "3point",
    stroke: input.stroke ?? defaultStroke(),
    chrome,
    newSheetFloor: input.newSheetFloor ?? 1,
    busy: input.busy ?? false,
    fileHtml: input.fileHtml ?? "",
    toast: input.toast,
  });

  return renderFrameHtml({
    "title-bar": titleBar,
    desk: `${renderDeskRegionHtml(input)}
    ${isPatchingSheet(sheet) ? "" : renderLegacyViewportToolsHtml(sheet)}
    ${renderLegacyDeskHintHtml(deskHintFor(input))}`,
    "status-strip": renderSheetTabsHtml({
      document: input.document,
      selectedSheetId: sheet.id,
      busy: input.busy ?? false,
    }),
  });
}
