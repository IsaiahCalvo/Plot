import type { Sheet } from "./sheet.ts";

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
