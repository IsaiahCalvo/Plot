import type { PlotDocument } from "../document/model.ts";
import { drawingNumber, findSheet, type Sheet } from "../document/sheet.ts";
import type { PageGo } from "../document/page-sources.ts";
import { isOpenScheduleKind } from "../document/schedule.ts";
import { applyChromeState } from "../shell/bind-chrome.ts";
import { openLeftPanel } from "../shell/chrome-state.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { openCoverPictureChooser } from "../shell/front-picture-panel.ts";
import { COVER_PICTURE_FIELD } from "../document/front-layout-cover.ts";
import { pageGo } from "../shell/page-card.ts";
import { openMore, openRailWindow } from "../shell/rail-more.ts";
import { openClosetCard } from "./closet-card.ts";
import { pickScheduleRow } from "./schedule-grid.ts";
import { typicalsPaneState } from "./typicals-pane.ts";
import { showTitleField } from "./print-ui.ts";

/**
 * One double-click rule (ux-architecture, slice 2): where a "Made by Plot"
 * card link, or a double-click on a page Plot draws, takes him. A closet
 * opens its card, a detail its Typical, a board or door row its Device, a
 * schedule row the grid at that row, a cover line its field, a Legend name
 * its row in the panel. The desk finds the hit; this file opens it.
 */

type Context = { readonly document: PlotDocument; readonly sheet: Sheet };

/** Everything on a generated page a double-click opens (the views draw these hits). */
export const PAGE_HIT_SELECTOR = "[data-open-closet], [data-open-typical], [data-open-device], [data-open-row], [data-open-field], [data-open-legend], [data-open-page], [data-open-left]";

/** The Go a hit on a generated page stands for. */
export function goOfHit(el: Element): PageGo | null {
  const data = (el as HTMLElement | SVGElement).dataset;
  if (data.openCloset) return { kind: "closet", key: data.openCloset };
  if (data.openTypical) return { kind: "typical", id: data.openTypical };
  if (data.openDevice) return { kind: "device", id: data.openDevice };
  if (data.openRow && data.rowSchedule && isOpenScheduleKind(data.rowSchedule)) return { kind: "schedule", schedule: data.rowSchedule, deviceId: data.openRow };
  if (data.openField) return { kind: "field", field: data.openField };
  if (data.openLegend) return { kind: "legend", blockId: data.openLegend };
  if (data.openPage) return { kind: "sheet", sheetId: data.openPage };
  if (data.openLeft === "sheets" || data.openLeft === "typicals" || data.openLeft === "closets" || data.openLeft === "stencil") return { kind: "pane", pane: data.openLeft };
  return null;
}

/** Open a Sheet by its tab, as a click on it does. */
function openSheetTab(sheetId: string): void {
  document.querySelector<HTMLElement>(`[data-sheet-tabs] [data-open-sheet="${CSS.escape(sheetId)}"]`)?.click();
}

/**
 * The window or More a rail field sits in, opened first (control sweep 6): the
 * right rail redesign moved the Legend rows into a window, and "12 kinds" on
 * A02 flashed a row nobody could see.
 */
function revealInRail(el: HTMLElement): boolean {
  const win = el.closest<HTMLElement>("[data-rail-window-pop]");
  if (win?.hidden && win.dataset.railWindowPop) {
    openRailWindow(win.dataset.railWindowPop);
    return true;
  }
  const more = el.closest<HTMLElement>("[data-rail-more-pop]");
  return Boolean(more?.hidden && more.dataset.railMorePop && openMore(more.dataset.railMorePop));
}

/** Focus the field (select its words), or flash the row. */
function markFound(el: HTMLElement): void {
  el.scrollIntoView({ block: "nearest" });
  el.focus({ preventScroll: true });
  if (el instanceof HTMLInputElement) el.select();
  el.classList.remove("is-found");
  void el.offsetWidth;
  el.classList.add("is-found");
  window.setTimeout(() => el.classList.remove("is-found"), 1400);
}

/** After a repaint: the right panel's field, focused and selected, or flashed when it is a row. */
export function focusPanel(selector: string): void {
  let tries = 0;
  const go = (): void => {
    // The rail's windows sit beside the panel's body, not in it (rail-more.ts).
    const el = document.querySelector<HTMLElement>(`.pp-body ${selector}, [data-rail-window-pop] ${selector}, [data-rail-more-pop] ${selector}`);
    if (!el) {
      if ((tries += 1) < 20) window.setTimeout(go, 50);
      return;
    }
    // A window that opens puts its own first field in focus on the next frame; this one goes after it.
    if (revealInRail(el)) window.requestAnimationFrame(() => window.requestAnimationFrame(() => markFound(el)));
    else markFound(el);
  };
  window.requestAnimationFrame(go);
}

/** The schedule grid at one row: open the table, then mark the row once it has drawn. */
function openScheduleAt(kind: string, deviceId: string | undefined): void {
  if (!isOpenScheduleKind(kind)) return;
  panelAction.peek()?.({ type: "openSchedule", kind }, "");
  if (!deviceId) return;
  let tries = 0;
  const mark = (): void => {
    if (document.querySelector(".sc-grid tbody tr")) {
      pickScheduleRow(deviceId);
      return;
    }
    if ((tries += 1) < 30) window.setTimeout(mark, 50);
  };
  window.requestAnimationFrame(mark);
}

/** Pick a Device where he placed it: its plan Sheet opens with it picked, and the panel shows its card. */
function openDevice(id: string, context: Context): void {
  const doc = context.document;
  const device = doc.devices.find((one) => one.id === id);
  if (!device) return;
  if (device.placement.kind !== "placed" || !findSheet(doc, device.placement.sheetId)) {
    panelAction.peek()?.({ type: "selectItems", sheetId: context.sheet.id, items: [] }, `${device.name} is not on a Sheet yet`);
    return;
  }
  const sheetId = device.placement.sheetId;
  openSheetTab(sheetId);
  panelAction.peek()?.({ type: "selectItems", sheetId, items: [{ kind: "device", id }] }, `${device.name} on ${drawingNumber(sheetId)}`);
}

/**
 * Open a left pane the way its rail button does: only the pane is built, not
 * the whole app (a full paint here flashed the paper). On the Typicals pane the
 * list shows, not an open Typical; "37 cable types" unfolds the Cable Types and
 * brings them into view.
 */
function openPane(pane: "closets" | "typicals" | "sheets" | "stencil", part?: "cables"): void {
  if (pane === "typicals") {
    typicalsPaneState.openId = null;
    if (part === "cables") typicalsPaneState.cablesOpen = true;
  }
  openLeftPanel(pane);
  applyChromeState();
  if (part !== "cables") return;
  requestAnimationFrame(() => {
    const fold = document.querySelector<HTMLDetailsElement>('[data-ty-fold="cables"]');
    if (!fold) return;
    fold.open = true;
    fold.scrollIntoView({ block: "start" });
  });
}

/** Where a card link or a double-click on a generated page takes him. */
export function runPageGo(go: PageGo, at: { x: number; y: number }, context: Context): void {
  switch (go.kind) {
    case "pane":
      openPane(go.pane, go.part);
      return;
    case "sheet":
      openSheetTab(go.sheetId);
      return;
    case "closet":
      openClosetCard(go.key, at);
      return;
    case "typical":
      window.dispatchEvent(new CustomEvent("plot:open-typical", { detail: go.id }));
      return;
    case "device":
      openDevice(go.id, context);
      return;
    case "schedule":
      openScheduleAt(go.schedule, go.deviceId);
      return;
    case "legend":
      focusPanel(`[data-front-legend="${CSS.escape(go.blockId)}"]`);
      return;
    case "field":
      if (go.field.startsWith("tb:")) {
        showTitleField.peek()?.(context.sheet.id, go.field.slice(3));
        return;
      }
      // The picture's place opens the chooser itself, inside this press (front-picture-panel.ts).
      if (go.field === COVER_PICTURE_FIELD) {
        openCoverPictureChooser();
        return;
      }
      if (openEmptyList(go.field)) return;
      focusPanel(panelSelector(go.field));
      return;
  }
}

/** The rail window each list of the front pages lives in. */
const LIST_WINDOWS: Record<string, string> = { "front-legend": "front-legend", "front-abbr": "front-abbr", "front-cable": "front-cables", "front-rfi": "front-rfi" };

/** A list with no row to land on yet (a new job's Legend) still opens: its window, where the first row is added. */
function openEmptyList(field: string): boolean {
  const key = LIST_WINDOWS[field.split(":")[0] ?? ""];
  if (!key || !document.querySelector(`[data-rail-window-pop="${CSS.escape(key)}"]`)) return false;
  const selector = panelSelector(field);
  if (document.querySelector(`.pp-body ${selector}, [data-rail-window-pop] ${selector}`)) return false;
  openRailWindow(key);
  return true;
}

/** Where a field name lands in the right panel: most are the field's own input, a few are a list or one row of it. */
function panelSelector(field: string): string {
  if (field === "front-status") return "[data-front-status]";
  if (field === "front-legend") return "[data-front-legend]";
  if (field === "front-abbr") return '[data-pp-edit="front-abbr-edit"]';
  if (field.startsWith("front-abbr:")) return `[data-pp-edit="front-abbr-edit"][data-code="${CSS.escape(field.slice("front-abbr:".length))}"]`;
  if (field === "front-cable") return "[data-front-cable]";
  if (field.startsWith("front-cable:")) return `[data-front-cable="${CSS.escape(field.slice("front-cable:".length))}"]`;
  if (field === "front-rfi") return '[data-pp-edit="front-rfi-gc"]';
  return `[data-pp-edit="${CSS.escape(field)}"]`;
}

// The card's links reach here through its slot: the desk loads this file, the panel does not need to.
pageGo.provide(runPageGo);
