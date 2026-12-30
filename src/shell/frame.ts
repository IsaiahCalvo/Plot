import { renderDeskRegionHtml, type DeskRenderInput } from "../sheet/desk.ts";
import { renderFrameHtml, windowBreakpoint } from "./layout.ts";
import { renderIconSpriteHtml } from "./icons.ts";
import { renderSheetTabsHtml } from "./title-bar.ts";
import { modeStripSlotHtml } from "../sheet/edit-mode.ts";
import { renderToolBarHtml } from "./tool-bar.ts";
import { headActionsHtml, renderContextRailHtml } from "./context-rail.ts";
import { renderTopBarHtml } from "./open-tabs.ts";
import { barsSize } from "./bottom-bars.ts";
import { propsFold } from "./props-fold.ts";
import { renderLeftSideHtml } from "./left-panel.ts";
import { noteFromToastHtml, renderCanvasReadoutHtml, renderToastHtml } from "./status-strip.ts";
import { chromeState, setChromeState } from "./chrome-state.ts";
import "./about.ts";
import "./appearance.ts";
import "./nightly.ts";
import "./shortcuts.ts";
import { slot } from "./paint-slots.ts";
import {
  renderPhoneBottomBarHtml,
  renderPhoneChipHtml,
  renderPhoneFileDrawerHtml,
  renderPhoneToolsHtml,
} from "./phone-bar.ts";
import type { Sheet } from "../document/sheet.ts";
import { pageScaleOf } from "../document/scale.ts";
import type { PlotDocument } from "../document/model.ts";
import { opensStencil } from "./stencil-open.ts";

/**
 * W1 owns this file. It is the only place that decides what goes in which region
 * of the frame, so restyling the chrome never edits the desk, the drawing tools
 * or the title block.
 *
 * `main.ts` hands the Stencil in as `stencilHtml` and it is painted straight
 * into the left panel, so nothing moves an element after the paint.
 */

/**
 * The left panel starts closed, as Rayon's does, except that a new, empty
 * plan Sheet opens the Stencil once: that Sheet's first job is Devices. Once
 * he has opened or shut a panel himself, his choice stands: shut, it came back
 * on every empty Sheet he turned to (owner 2026-12-27).
 */
function autoOpenStencil(document: PlotDocument, sheet: Sheet | null): void {
  const state = chromeState();
  if (!sheet || state.autoOpenedFor === sheet.id) {
    return;
  }
  setChromeState({ autoOpenedFor: sheet.id });
  if (opensStencil(document, sheet) && state.leftPanel === null && !state.leftPanelChosen) {
    setChromeState({ leftPanel: "stencil", lastLeftPanel: "stencil" });
  }
}

export function renderAppFrameHtml(input: DeskRenderInput & { stencilHtml?: string; openFile?: string | null; openPath?: string | null }): string {
  const sheet = input.sheet ?? null;
  const busy = input.busy ?? false;
  const tool = input.tool ?? "select";
  autoOpenStencil(input.document, sheet);
  return renderFrameHtml({
    "top-bar": renderTopBarHtml({ active: input.openPath ?? null, actionsHtml: headActionsHtml({ document: input.document, busy }) }),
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
    "canvas-top": `${renderSheetTabsHtml({ document: input.document, selectedSheetId: sheet?.id ?? null, busy, modeStripHtml: modeStripSlotHtml(input.focus) })}
      ${renderPhoneChipHtml(sheet)}
      ${slot("toast", renderToastHtml(noteFromToastHtml(input.toast)))}
      ${slot("readout", renderCanvasReadoutHtml())}`,
    desk: renderDeskRegionHtml(input),
    "tool-bar": frameToolBarHtml(input),
    "right-rail": renderContextRailHtml({
      document: input.document,
      sheet,
      tool,
      busy,
      pendingMarkerNoteId: input.pendingMarkerNoteId ?? null,
      pendingMarkerPuff: input.pendingMarkerPuff ?? false,
      openFile: input.openFile ?? null,
    }),
    phone: `${renderPhoneBottomBarHtml()}${renderPhoneFileDrawerHtml({ document: input.document, openFile: input.openFile ?? null })}`,
  }, initialFrameClass());
}

/**
 * The tool bar region alone, as the frame paints it: Search opening or closing
 * draws only this (main.ts dockPaint), not the whole app.
 */
export function frameToolBarHtml(input: Pick<DeskRenderInput, "sheet" | "tool" | "circleConstruction" | "arcConstruction" | "focus">): string {
  const sheet = input.sheet ?? null;
  const tool = input.tool ?? "select";
  return `${renderToolBarHtml({
    tool,
    hasUnderlay: Boolean(sheet?.viewport.underlay),
    scale: sheet?.viewport.underlay ? (pageScaleOf(sheet.viewport.underlay)?.paperInPerWorldIn ?? null) : null,
    circle: input.circleConstruction,
    arc: input.arcConstruction,
    focus: input.focus,
  })}${renderPhoneToolsHtml(tool)}`;
}

/**
 * The breakpoint and the open panel, painted into the frame's first markup.
 * `bindDesk` measures the desk before `applyChromeState` runs, so a frame that
 * started with the desktop grid on a phone would fit the Sheet to the wrong box
 * for one frame, and a tap in that frame would land on the wrong thing.
 */
function initialFrameClass(): string {
  const breakpoint = windowBreakpoint();
  const state = chromeState();
  const leftShown = breakpoint === "phone"
    ? state.phoneStop === "sheets" || state.phoneStop === "stencil" || state.phoneStop === "layers"
    : state.leftPanel !== null;
  // The bars' size and a shut right panel are in the first markup too, so the first fit has the right room.
  const shut = breakpoint !== "phone" && !propsFold.get().open;
  return `is-${breakpoint}${leftShown ? " is-left-open" : ""} bars-${barsSize.get()}${shut ? " is-props-shut" : ""}" data-breakpoint="${breakpoint}" data-phone-open="${state.phoneStop ?? ""}`;
}
