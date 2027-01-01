import type { LinkStyle } from "../document/placed-marks.ts";
import type { Point } from "../document/geom.ts";
import { createStore } from "../shell/store.ts";

/** What the Stamp, Note and Hyperlink tools hold between two clicks (place-marks.ts). */

/** The stamp the next click drops (placed-marks.ts STAMPS); null until he picks a tile. */
export const armedStamp = createStore<string | null>(null);

/** A Hyperlink drawn and waiting for the area it opens: the next box dragged, on any Page. */
export type PendingLink = { readonly sheetId: string; readonly a: Point; readonly b: Point; readonly style: LinkStyle; readonly color: string };
export const pendingLink = createStore<PendingLink | null>(null);

export const CHOOSE_AREA = "Drag a box round the area the link should open.";

/** The short line over the tool bar. */
export function placePrompt(tool: "stamp" | "sticky" | "hyperlink"): string {
  if (tool === "stamp") return armedStamp.get() ? "Click where the stamp goes" : "Pick a stamp, then click the page";
  if (tool === "sticky") return "Click where the note goes";
  return pendingLink.get() ? CHOOSE_AREA.replace(/\.$/, "") : "Drag a box where the link goes";
}
