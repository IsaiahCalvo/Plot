import type { Sheet } from "./sheet.ts";
import { isPatchingSheet } from "./patching.ts";

/**
 * A riser or system diagram he draws himself: a Section C Sheet of kind "plan"
 * with no Underlay (the LENS, paging and clock risers and the system diagram
 * seed one; sheet.ts holdsDevices). Isaiah's rules say risers follow Visio, so
 * on this Sheet a click picks a Shape at once, as on a Visio page, instead of
 * AutoCAD's paper space, where the first click picks the Viewport's frame.
 * Floor plans (Section B) and every other Sheet keep AutoCAD's rule.
 */
export function isDiagramPage(sheet: Pick<Sheet, "id" | "kind" | "viewport"> | null | undefined): boolean {
  return !!sheet && sheet.kind === "plan" && /^C\d+$/.test(sheet.id) && !sheet.viewport.underlay;
}

/**
 * The Pages whose Devices and drawn marks he picks, drags and box-selects right
 * on the Page, one click each, as Survey does (KAL-1001: Isaiah, 2026-12-23,
 * "every feature the apps share must be the same", Survey first). It replaces
 * the paper-space rule of 2026-10-20 and 2026-10-02, where a click on a plan
 * picked only the Viewport's frame. A double-click still goes into the
 * Viewport, where zoom and pan set what prints. The Pages Plot lays out itself
 * (schedules, wall layouts, risers) keep their own picks: their rows and boxes.
 */
export function picksOnPage(sheet: Pick<Sheet, "id" | "kind" | "generated"> | null | undefined): boolean {
  return !!sheet && !isPatchingSheet(sheet);
}
