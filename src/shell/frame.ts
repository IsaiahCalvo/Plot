import { renderDeskRegionHtml, type DeskRenderInput } from "../sheet/desk.ts";
import { renderFrameHtml } from "./layout.ts";
import { renderIconSpriteHtml } from "./icons.ts";
import { renderTitleBarHtml } from "./title-bar.ts";
import { renderToolBarHtml } from "./tool-bar.ts";
import { renderContextRailHtml } from "./context-rail.ts";
import { noteFromToastHtml, renderStatusStripHtml } from "./status-strip.ts";
import {
  renderDeskOnlyListHtml,
  renderPhoneBottomBarHtml,
  renderPhoneFileDrawerHtml,
  renderPhoneSheetsDrawerHtml,
} from "./phone-bar.ts";

/**
 * W1 owns this file. It is the only place that decides what goes in which region
 * of the frame, so restyling the chrome never edits the desk, the drawing tools
 * or the title block.
 *
 * The left rail is left empty here on purpose. `main.ts` still emits the Stencil
 * as a sibling of the frame, so `bind-chrome.ts` moves that one element into the
 * `left-rail` region after every paint. The integration request in
 * `docs/ui/integration-requests/w1.md` asks for the render call to move instead.
 */
export function renderAppFrameHtml(input: DeskRenderInput): string {
  const sheet = input.sheet;
  const busy = input.busy ?? false;
  const tool = input.tool ?? "select";
  return renderFrameHtml({
    "title-bar": `${renderIconSpriteHtml()}${renderTitleBarHtml({
      document: input.document,
      selectedSheetId: sheet?.id ?? null,
      busy,
      fileHtml: input.fileHtml ?? "",
    })}`,
    "tool-bar": `${renderToolBarHtml({
      tool,
      hasUnderlay: Boolean(sheet?.viewport.underlay),
    })}${renderDeskOnlyListHtml()}`,
    desk: renderDeskRegionHtml(input),
    "right-rail": renderContextRailHtml({
      document: input.document,
      sheet,
      tool,
      pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
      pendingMarkerPuff: input.pendingMarkerPuff ?? false,
    }),
    "status-strip": `${renderStatusStripHtml({
      tool,
      document: input.document,
      sheet: sheet ?? null,
      note: noteFromToastHtml(input.toast),
    })}
      ${renderPhoneBottomBarHtml()}
      ${renderPhoneSheetsDrawerHtml({ document: input.document, sheet: sheet ?? null })}
      ${renderPhoneFileDrawerHtml({ document: input.document })}`,
  });
}
