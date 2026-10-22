import { boxRects, GRID_IN, nextBoxId, type HandBox, type HandKind, type HandLayout } from "../document/hand-gear.ts";
import type { PartRef } from "../document/hand-parts.ts";
import type { HandGearAction } from "../document/hand-gear-actions.ts";

/**
 * Boxes copied off a layout he draws himself, and the steps that add them
 * again: Duplicate (Ctrl+D), Copy, Cut and Paste, as Visio's Edit keys do
 * ("Keyboard shortcuts for Visio": Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D). A rack
 * taken with its gear keeps the gear in it; each copy takes the next tag.
 */

export type ClipBox = {
  readonly part: PartRef;
  readonly byOthers: boolean;
  /** Real inches from the group's top-left. */
  readonly dx: number;
  readonly dy: number;
  /** In a rack copied with it: that rack's place in the list, and the U. */
  readonly rackOf?: number;
  readonly u?: number;
  /** In a rack left behind: that rack's id on the Sheet it came from. */
  readonly rackFrom?: string;
};

export type Taken = { readonly boxes: readonly ClipBox[]; readonly origin: { readonly x: number; readonly y: number } };

/** The boxes picked, with the gear of any rack among them, as a list a paste can add back. */
export function takeBoxes(layout: HandLayout, ids: readonly string[]): Taken | null {
  const wanted = new Set(ids);
  const racks = new Set(layout.boxes.filter((b) => wanted.has(b.id)).map((b) => b.id));
  const free = layout.boxes.filter((b) => wanted.has(b.id) && !(b.rack && racks.has(b.rack.box)));
  const riding = layout.boxes.filter((b) => b.rack && racks.has(b.rack.box) && (wanted.has(b.id) || wanted.has(b.rack.box)));
  const rects = boxRects(layout);
  const tops = free.map((b) => rects.get(b.id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  if (tops.length === 0) return null;
  const origin = { x: Math.min(...tops.map((r) => r.x)), y: Math.min(...tops.map((r) => r.y)) };
  const order = [...free, ...riding];
  const boxes = order.map((b): ClipBox => {
    const r = rects.get(b.id) ?? { x: origin.x, y: origin.y };
    const base = { part: b.part, byOthers: Boolean(b.byOthers), dx: r.x - origin.x, dy: r.y - origin.y };
    if (b.rack && racks.has(b.rack.box)) return { ...base, rackOf: order.findIndex((o) => o.id === b.rack!.box), u: b.rack.u };
    return b.rack ? { ...base, rackFrom: b.rack.box } : base;
  });
  return { boxes, origin };
}

/** The steps that add the boxes with their top-left at `at`, and the ids they will take, in order. */
export function addBoxActions(layout: HandLayout, sheetId: string, taken: Taken, at: { x: number; y: number }, sameSheet: boolean): { actions: HandGearAction[]; ids: string[] } {
  let fake: HandLayout = layout;
  const ids: string[] = [];
  const actions: HandGearAction[] = [];
  for (const one of taken.boxes) {
    const id = nextBoxId(fake);
    fake = { ...fake, boxes: [...fake.boxes, { id, tag: "", part: one.part, xIn: 0, yIn: 0 } as HandBox] };
    ids.push(id);
    const rack = one.rackOf !== undefined ? { rack: ids[one.rackOf]!, u: one.u! }
      : sameSheet && one.rackFrom && layout.boxes.some((b) => b.id === one.rackFrom) ? { rack: one.rackFrom } : {};
    actions.push({ type: "addHandBox", sheetId, part: one.part, xIn: at.x + one.dx, yIn: at.y + one.dy, ...rack, ...(one.byOthers ? { byOthers: true } : {}) });
  }
  return { actions, ids };
}

type Clip = Taken & { readonly kind: HandKind; readonly from: string; pastes: number };
let clip: Clip | null = null;
/** The last copy came from his boxes, not the plan's: Ctrl+V on a layout pastes boxes. */
let fresh = false;

export function copyBoxes(layout: HandLayout, sheetId: string, ids: readonly string[], cut: boolean): number {
  const taken = takeBoxes(layout, ids);
  if (!taken) return 0;
  // A cut leaves the spot clear, so the first paste on the same Sheet goes back in it.
  clip = { ...taken, kind: layout.kind, from: sheetId, pastes: cut ? -1 : 0 };
  fresh = true;
  return taken.boxes.length;
}

/** The plan copied or cut its own pick: Ctrl+V is the plan's again. */
export function planCopied(): void {
  fresh = false;
}

export function canPasteOn(layout: HandLayout | null | undefined): boolean {
  return Boolean(fresh && clip && layout && layout.kind === clip.kind);
}

/** The paste's steps: on the Sheet it came from, one grid step on from the last copy; elsewhere, the same spot. */
export function pasteActions(layout: HandLayout, sheetId: string): { actions: HandGearAction[]; ids: string[] } | null {
  if (!clip || !canPasteOn(layout)) return null;
  const same = clip.from === sheetId;
  const step = same ? GRID_IN[layout.kind] * (clip.pastes + 1) : 0;
  if (same) clip.pastes += 1;
  return addBoxActions(layout, sheetId, clip, { x: clip.origin.x + step, y: clip.origin.y + step }, same);
}
