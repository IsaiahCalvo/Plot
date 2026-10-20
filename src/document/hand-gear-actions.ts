import { emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet } from "./sheet.ts";
import { nextFreeSheetId } from "./sheet-actions.ts";
import { EDC_ARCH_D_TEMPLATE } from "./template.ts";
import { boxRects, DEFAULT_SCALE, findBox, HAND_SCALES, HAND_TITLE, nextBoxId, nextTag, withoutRack, type HandBox, type HandKind, type HandLayout, type HandScale } from "./hand-gear.ts";
import { HandGearError, settle, type Landing } from "./hand-gear-snap.ts";
import { cleanTyped, isTyped, partOf, typedProblem, type PartRef } from "./hand-parts.ts";

/**
 * The steps of a layout he draws himself (BUILD-PLAN slice 18). Each is one
 * Plot action, so a drop, a drag, a tag typed or a box deleted is one undo
 * step, and the desk, the CLI and `plot act` write through the same code.
 */

export type HandGearAction =
  | { readonly type: "addHandLayout"; readonly section: string; readonly kind: HandKind; readonly title?: string; readonly scale?: HandScale }
  | {
      readonly type: "addHandBox";
      readonly sheetId: string;
      readonly part: PartRef;
      /** Top-left, real inches from the drawing's top-left. */
      readonly xIn: number;
      readonly yIn: number;
      readonly tag?: string;
      readonly byOthers?: boolean;
      /** A rack by id or tag, and the U its bottom sits on (absent: the first free from the top). */
      readonly rack?: string;
      readonly u?: number;
    }
  | {
      readonly type: "moveHandBox";
      readonly sheetId: string;
      readonly box: string;
      readonly xIn?: number;
      readonly yIn?: number;
      readonly rack?: string;
      readonly u?: number;
      readonly toSheet?: string;
      /** The snap step, real inches, finer than the grid: Visio's Shift+arrow nudge. */
      readonly step?: number;
    }
  | { readonly type: "editHandBox"; readonly sheetId: string; readonly box: string; readonly tag?: string; readonly byOthers?: boolean }
  | { readonly type: "deleteHandBox"; readonly sheetId: string; readonly box: string }
  | { readonly type: "setHandScale"; readonly sheetId: string; readonly scale: HandScale }
  /** Tie the layout to a closet (its gear counts as that closet's on G01 and the riser), or to none with null. */
  | { readonly type: "setHandCloset"; readonly sheetId: string; readonly closetId: string | null };

export const HAND_ACTION_TYPES = ["addHandLayout", "addHandBox", "moveHandBox", "editHandBox", "deleteHandBox", "setHandScale", "setHandCloset"] as const;

export function isHandGearAction(action: { readonly type: string }): action is HandGearAction {
  return (HAND_ACTION_TYPES as readonly string[]).includes(action.type);
}

export { HandGearError } from "./hand-gear-snap.ts";

type Section = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
type Host = { readonly project: { readonly name: string }; readonly sections: readonly Section[] };

function newSheet(host: Host, action: Extract<HandGearAction, { type: "addHandLayout" }>): Host {
  const section = host.sections.find((item) => item.letter === action.section);
  if (!section) throw new HandGearError(`There is no Section ${action.section}.`);
  const title = action.title?.replace(/\s+/g, " ").trim() || HAND_TITLE[action.kind];
  const scale = action.scale && HAND_SCALES.includes(action.scale) ? action.scale : DEFAULT_SCALE[action.kind];
  const sheet: Sheet = {
    id: nextFreeSheetId(host.sections, section.letter),
    name: title,
    kind: "schedule",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: withSetWideTitle(emptyTitleBlock({ projectName: host.project.name, drawingTitle: title, template: EDC_ARCH_D_TEMPLATE }), titleSourceSheet(host as never)?.titleBlock),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
    handLayout: { kind: action.kind, scale, boxes: [] },
  };
  return { ...host, sections: host.sections.map((item) => (item === section ? { ...item, sheets: [...item.sheets, sheet] } : item)) };
}

function sheetOf(host: Host, id: string): Sheet & { handLayout: HandLayout } {
  const sheet = host.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
  if (!sheet) throw new HandGearError(`There is no Sheet ${id}.`);
  if (!sheet.handLayout) throw new HandGearError(`${id} is not a layout you draw yourself.`);
  return sheet as Sheet & { handLayout: HandLayout };
}

function withLayout(host: Host, id: string, layout: HandLayout): Host {
  return { ...host, sections: host.sections.map((s) => (s.sheets.some((one) => one.id === id) ? { ...s, sheets: s.sheets.map((one) => (one.id === id ? { ...one, handLayout: layout } : one)) } : s)) };
}

const cleanTag = (tag: string) => tag.replace(/\s+/g, " ").trim().slice(0, 40);

function boxOf(layout: HandLayout, ref: string): HandBox {
  const box = findBox(layout, ref);
  if (!box) throw new HandGearError(`There is no box "${ref}" on this Sheet.`);
  return box;
}

function addBox(host: Host, a: Extract<HandGearAction, { type: "addHandBox" }>): Host {
  const sheet = sheetOf(host, a.sheetId);
  const layout = sheet.handLayout;
  if (isTyped(a.part)) {
    const problem = typedProblem(a.part);
    if (problem) throw new HandGearError(problem);
  }
  const ref = isTyped(a.part) ? cleanTyped(a.part) : { id: a.part.id };
  const part = partOf(ref);
  if (!part) throw new HandGearError(`Plot has no part "${"id" in ref ? ref.id : ""}". Type its part number instead.`);
  if (!Number.isFinite(a.xIn) || !Number.isFinite(a.yIn)) throw new HandGearError("Give the box a spot on the drawing.");
  const at = settle(layout, part, viewportBoxInches(sheet), a.xIn, a.yIn, undefined, a.rack ? { rack: a.rack, ...(a.u !== undefined ? { u: a.u } : {}) } : undefined);
  const tag = a.tag !== undefined ? cleanTag(a.tag) : nextTag(layout, part.prefix);
  const box: HandBox = { id: nextBoxId(layout), tag, part: ref, xIn: at.xIn, yIn: at.yIn, ...(at.rack ? { rack: at.rack } : {}), ...(a.byOthers ? { byOthers: true as const } : {}) };
  return withLayout(host, sheet.id, { ...layout, boxes: [...layout.boxes, box] });
}

/** A box and the boxes in it (a rack's gear), as they sit now, out of their rack when it stays behind. */
function lifted(layout: HandLayout, box: HandBox): HandBox[] {
  const inside = layout.boxes.filter((b) => b.rack?.box === box.id);
  return [box, ...inside];
}

function moveBox(host: Host, a: Extract<HandGearAction, { type: "moveHandBox" }>): Host {
  const sheet = sheetOf(host, a.sheetId);
  const layout = sheet.handLayout;
  const box = boxOf(layout, a.box);
  const part = partOf(box.part)!;
  const rect = boxRects(layout).get(box.id)!;
  if (a.toSheet && a.toSheet !== sheet.id) {
    const target = sheetOf(host, a.toSheet);
    if (target.handLayout.kind !== layout.kind) throw new HandGearError(`${a.toSheet} is a ${target.handLayout.kind} layout. Move it to a ${layout.kind} layout.`);
    const going = lifted(layout, box);
    let into = target.handLayout;
    const ids = new Map<string, string>();
    for (const b of going) {
      const id = nextBoxId(into);
      ids.set(b.id, id);
      const tagFree = !into.boxes.some((o) => o.tag && o.tag.toLowerCase() === b.tag.toLowerCase());
      const tag = tagFree ? b.tag : nextTag(into, partOf(b.part)?.prefix ?? "");
      const spot = b === box ? settle(into, part, viewportBoxInches(target), a.xIn ?? rect.x, a.yIn ?? rect.y) : null;
      const moved: HandBox = b === box ? { ...withoutRack(b), id, tag, xIn: spot!.xIn, yIn: spot!.yIn, ...(spot!.rack ? { rack: spot!.rack } : {}) } : { ...b, id, tag, rack: { box: ids.get(b.rack!.box)!, u: b.rack!.u } };
      into = { ...into, boxes: [...into.boxes, moved] };
    }
    const gone = new Set(going.map((b) => b.id));
    const left = withLayout(host, sheet.id, { ...layout, boxes: layout.boxes.filter((b) => !gone.has(b.id)) });
    return withLayout(left, target.id, into);
  }
  const moved = movedLayout(layout, viewportBoxInches(sheet), box, a.xIn ?? rect.x, a.yIn ?? rect.y, a.rack ? { rack: a.rack, ...(a.u !== undefined ? { u: a.u } : {}) } : undefined, a.step);
  return moved.layout === layout ? host : withLayout(host, sheet.id, moved.layout);
}

/**
 * The layout with one box moved to where it lands from a top-left, real
 * inches: the step and the desk's live drag both call this, so the box he
 * drags is drawn where the drop leaves it. The same layout when it stays put.
 */
export function movedLayout(layout: HandLayout, view: ReturnType<typeof viewportBoxInches>, box: HandBox, xIn: number, yIn: number, want?: { rack: string; u?: number }, step?: number): { layout: HandLayout; at: Landing } {
  const part = partOf(box.part)!;
  const rect = boxRects(layout).get(box.id)!;
  const at = settle(layout, part, view, xIn, yIn, box.id, want, step);
  const next: HandBox = { ...withoutRack(box), xIn: at.rack ? rect.x : at.xIn, yIn: at.rack ? rect.y : at.yIn, ...(at.rack ? { rack: at.rack } : {}) };
  if (JSON.stringify(next) === JSON.stringify(box)) return { layout, at };
  return { layout: { ...layout, boxes: layout.boxes.map((b) => (b.id === box.id ? next : b)) }, at };
}

function editBox(host: Host, a: Extract<HandGearAction, { type: "editHandBox" }>): Host {
  const sheet = sheetOf(host, a.sheetId);
  const layout = sheet.handLayout;
  const box = boxOf(layout, a.box);
  let next: HandBox = box;
  if (a.tag !== undefined) {
    const tag = cleanTag(a.tag);
    if (tag && layout.boxes.some((b) => b.id !== box.id && b.tag.toLowerCase() === tag.toLowerCase())) throw new HandGearError(`${tag} is already on this Sheet. Pick another tag.`);
    next = { ...next, tag };
  }
  if (a.byOthers !== undefined) {
    const { byOthers: _was, ...rest } = next;
    next = a.byOthers ? { ...rest, byOthers: true } : rest;
  }
  if (JSON.stringify(next) === JSON.stringify(box)) return host;
  return withLayout(host, sheet.id, { ...layout, boxes: layout.boxes.map((b) => (b.id === box.id ? next : b)) });
}

/** A rack deleted leaves its gear on the wall where it hung. */
function deleteBox(host: Host, a: Extract<HandGearAction, { type: "deleteHandBox" }>): Host {
  const sheet = sheetOf(host, a.sheetId);
  const layout = sheet.handLayout;
  const box = boxOf(layout, a.box);
  const rects = boxRects(layout);
  const boxes = layout.boxes.filter((b) => b.id !== box.id).map((b) => (b.rack?.box === box.id ? { ...withoutRack(b), xIn: rects.get(b.id)!.x, yIn: rects.get(b.id)!.y } : b));
  return withLayout(host, sheet.id, { ...layout, boxes });
}

function setScale(host: Host, a: Extract<HandGearAction, { type: "setHandScale" }>): Host {
  const sheet = sheetOf(host, a.sheetId);
  if (!HAND_SCALES.includes(a.scale)) throw new HandGearError(`Pick a scale: ${HAND_SCALES.map((s) => `${s}"`).join(", ")} to the foot.`);
  return sheet.handLayout.scale === a.scale ? host : withLayout(host, sheet.id, { ...sheet.handLayout, scale: a.scale });
}

function setCloset(host: Host, a: Extract<HandGearAction, { type: "setHandCloset" }>): Host {
  const sheet = sheetOf(host, a.sheetId);
  const layout = sheet.handLayout;
  if (a.closetId === null) {
    if (!layout.closet) return host;
    const { closet: _was, ...rest } = layout;
    return withLayout(host, sheet.id, rest);
  }
  const closets = (host as { readonly closets?: readonly { readonly id: string }[] }).closets ?? [];
  if (!closets.some((c) => c.id === a.closetId)) throw new HandGearError("There is no such closet. Add it in the Closets pane first.");
  return layout.closet === a.closetId ? host : withLayout(host, sheet.id, { ...layout, closet: a.closetId });
}

export function applyHandGearAction<D extends Host>(document: D, action: HandGearAction): D {
  switch (action.type) {
    case "addHandLayout": return newSheet(document, action) as D;
    case "addHandBox": return addBox(document, action) as D;
    case "moveHandBox": return moveBox(document, action) as D;
    case "editHandBox": return editBox(document, action) as D;
    case "deleteHandBox": return deleteBox(document, action) as D;
    case "setHandScale": return setScale(document, action) as D;
    case "setHandCloset": return setCloset(document, action) as D;
  }
}
