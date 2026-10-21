import { applyAction, type PlotAction, type PlotDocument } from "../model.ts";
import { wallFieldPlan } from "./columns.ts";
import { addedOffset } from "./draw-wall.ts";
import type { ClosetGear } from "./gear.ts";
import { addActions, closetBoxes, findBox, offsetActions } from "./gear-actions.ts";
import type { OverrideBy } from "../overrides.ts";

/**
 * Add a box from the catalog as one step, set clear of every box on the wall: where Plot packs
 * it, or, when a box he moved sits there, the next clear spot (draw-wall.ts `addedOffset`).
 */
export function addBoxActions(document: PlotDocument, gear: ClosetGear, text: string, tag?: string, by: OverrideBy = "desk"): PlotAction[] {
  const add = addActions(document, gear, text, tag, by) as PlotAction[];
  const after = add.reduce((doc, action) => applyAction({ document: doc, action }), document);
  const now = wallFieldPlan(after).gear.find((one) => one.closet.key === gear.closet.key);
  const had = new Set(closetBoxes(gear).map((row) => row.item.key));
  const made = now?.wall.find((item) => !had.has(item.key));
  const off = now && made ? addedOffset(now.wall, made.key) : null;
  return now && made && off ? [...add, ...(offsetActions(now, findBox(now, made.key), off, by) as PlotAction[])] : add;
}
