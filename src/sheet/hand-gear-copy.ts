import { applyHandGearAction, type HandGearAction } from "../document/hand-gear-actions.ts";
import type { HandLayout } from "../document/hand-gear.ts";
import { addBoxActions, takeBoxes } from "./hand-gear-clip.ts";
import { handSheetOf } from "./hand-gear-pick.ts";
import { sheetHost } from "./sheet-manage.ts";

/**
 * Ctrl+drag (Cmd on a Mac) on a layout he draws drops copies of the boxes
 * and leaves them where they were (copy-drag.ts says where that comes from).
 * The copies are the steps Duplicate and Paste use (hand-gear-clip.ts): a
 * rack copied with its gear keeps the gear in it, and each copy takes the
 * next tag. The layout is worked out with the copies in it so the drag shows
 * them where the drop will put them, snapped as the drop snaps them.
 */
export type HandCopy = { readonly layout: HandLayout; readonly actions: HandGearAction[]; readonly ids: readonly string[] };

type Sheetish = NonNullable<ReturnType<typeof handSheetOf>>;

/** The boxes copied (dx, dy) real inches from where they sit, or null where they cannot go. */
export function handCopyAt(sheet: Sheetish, ids: readonly string[], dxIn: number, dyIn: number): HandCopy | null {
  const taken = takeBoxes(sheet.handLayout, ids);
  const doc = sheetHost.peek()?.document();
  if (!taken || !doc) return null;
  // Not "same sheet": a box copied out of a rack lands where it is dropped, not back in that rack.
  const { actions, ids: made } = addBoxActions(sheet.handLayout, sheet.id, taken, { x: taken.origin.x + dxIn, y: taken.origin.y + dyIn }, false);
  try {
    let next = doc;
    for (const action of actions) next = applyHandGearAction(next, action);
    const after = handSheetOf(next, sheet.id);
    return after ? { layout: after.handLayout, actions, ids: made } : null;
  } catch {
    return null;
  }
}
