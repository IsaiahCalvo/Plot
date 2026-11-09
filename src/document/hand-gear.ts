import { HAND_SCALES, scaleOf, type HandScale } from "./hand-scale.ts";
import { cleanTyped, HAND_KINDS, isTyped, partOf, typedProblem, type HandKind, type HandPart, type HandTyped, type PartRef } from "./hand-parts.ts";
import { overridesOf, type OverrideHost } from "./overrides.ts";
import { gearKeyParts, isModelPick, type TypedModel } from "./wall-fields/gear-overrides.ts";

/**
 * A wall or panel layout he draws himself (BUILD-PLAN slice 18): a Sheet
 * whose boxes he drags from the Equipment Stencil at their real size for
 * the Sheet's scale. Each box keeps where it sits in real inches from the
 * drawing's top-left corner, or, in a rack, which rack and which U row its
 * bottom sits on, so a rack carries its gear when it moves. The key, the
 * current table and each rack's Rack Power table are read from the boxes
 * (hand-gear-draw.ts), so they always sum what is placed.
 */

export type { HandKind } from "./hand-parts.ts";

/** Inches to the foot on 11 x 17, the paper Plot's scale words are true on: 1" = 1'-0". */
export { HAND_SCALES, handScaleWords, scaleOf, type HandScale } from "./hand-scale.ts";
export const DEFAULT_SCALE: Record<HandKind, HandScale> = { wall: "1", panel: "1-1/2" };

export type HandBox = {
  /** Unique on its Sheet: "b1". */
  readonly id: string;
  /** Printed on it; blank for plywood, a trough or a cable manager. */
  readonly tag: string;
  readonly part: PartRef;
  /** Real inches from the drawing's top-left to the box's top-left. A box in a rack takes the rack's place instead. */
  readonly xIn: number;
  readonly yIn: number;
  /** In a rack: the rack box's id and the U row its bottom sits on (1 is the bottom row). */
  readonly rack?: { readonly box: string; readonly u: number };
  readonly byOthers?: true;
};

export type HandLayout = {
  readonly kind: HandKind;
  readonly scale: HandScale;
  readonly boxes: readonly HandBox[];
  /**
   * The closet this layout is the wall or panel of (hand-gear-feed.ts): its gear
   * counts as that closet's, on G01 and in the riser's closet box. Absent: tied
   * to no closet, so G01 lists it under its own page and the riser leaves it out.
   */
  readonly closet?: string;
};

export const scaleWords = (scale: HandScale): string => `${scale}" = 1'-0"`;
export const HAND_TITLE: Record<HandKind, string> = { wall: "Wall Layout", panel: "Panel Layout" };

/** Paper kept clear: a margin round the drawing, and a column on the right for the key and the tables. */
export const HAND_PAD_IN = 0.5;
export const HAND_TABLES_IN = 7.6;
/** The grid boxes snap to off a rack: 2 in on a wall's plywood, 1/2 in inside a panel. */
export const GRID_IN: Record<HandKind, number> = { wall: 2, panel: 0.5 };
export const U_IN = 1.75;

/**
 * The grid step a drag snaps to, real inches. Visio's variable grid: the step
 * halves while one step is more than 8 px on screen, down to an eighth of the
 * grid (a quarter inch on a wall, a sixteenth on a panel), so a box follows the
 * hand at any zoom. A fixed
 * 2" step hopped 8 px at fit and 27 px at 100% (drag audit, 2026-11-09).
 */
export function dragStepIn(gridIn: number, pxPerRealIn: number): number {
  let step = gridIn;
  const least = gridIn / 8;
  while (step * pxPerRealIn > 8 && step > least) step /= 2;
  return step;
}

type ViewBox = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** The drawing area: its top-left in Viewport inches, its size in real inches, and paper inches per real inch. */
export function handArea(layout: Pick<HandLayout, "scale">, view: ViewBox): { x: number; y: number; w: number; h: number; s: number } {
  const s = scaleOf(layout.scale);
  return { x: HAND_PAD_IN, y: HAND_PAD_IN, w: Math.max(1, view.w - HAND_PAD_IN * 3 - HAND_TABLES_IN) / s, h: Math.max(1, view.h - HAND_PAD_IN * 2) / s, s };
}

export type Rect = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** A rack's rails: the U rows are 1.75 in, centered top to bottom, 19 in wide. */
export function railsOf(rack: Rect, units: number): Rect {
  const h = units * U_IN;
  return { x: rack.x + Math.max(0, (rack.w - 19) / 2), y: rack.y + Math.max(0, (rack.h - h) / 2), w: Math.min(19, rack.w), h };
}

/** Where every box sits, real inches: a box in a rack follows the rack. */
export function boxRects(layout: HandLayout): Map<string, Rect> {
  const out = new Map<string, Rect>();
  const byId = new Map(layout.boxes.map((b) => [b.id, b]));
  for (const box of layout.boxes) {
    const part = partOf(box.part);
    if (!part) continue;
    const rack = box.rack ? byId.get(box.rack.box) : undefined;
    const rackPart = rack && !rack.rack ? partOf(rack.part) : undefined;
    if (rack && rackPart?.role === "rack" && box.rack) {
      const rails = railsOf({ x: rack.xIn, y: rack.yIn, w: rackPart.size.w, h: rackPart.size.h }, rackPart.units ?? 1);
      const n = part.units ?? 1;
      out.set(box.id, { x: rails.x, y: rails.y + ((rackPart.units ?? 1) - (box.rack.u - 1) - n) * U_IN, w: part.size.w, h: n * U_IN });
    } else {
      out.set(box.id, { x: box.xIn, y: box.yIn, w: part.size.w, h: part.size.h });
    }
  }
  return out;
}

/** The boxes in one rack, bottom U first. */
export function rackItems(layout: HandLayout, rackId: string): HandBox[] {
  return layout.boxes.filter((b) => b.rack?.box === rackId).sort((a, b) => a.rack!.u - b.rack!.u);
}

/** The next tag in a series on this Sheet: UPS-1, UPS-2. */
export function nextTag(layout: HandLayout, prefix: string): string {
  if (!prefix) return "";
  let top = 0;
  for (const box of layout.boxes) {
    const m = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)$`).exec(box.tag);
    if (m) top = Math.max(top, Number(m[1]));
  }
  return `${prefix}-${top + 1}`;
}

export function nextBoxId(layout: HandLayout): string {
  const used = new Set(layout.boxes.map((b) => b.id));
  for (let n = layout.boxes.length + 1; ; n += 1) if (!used.has(`b${n}`)) return `b${n}`;
}

/** A box by its id ("b3") or its tag ("UPS-1"), any case. */
export function findBox(layout: HandLayout, ref: string): HandBox | undefined {
  const want = ref.trim().toLowerCase();
  return layout.boxes.find((b) => b.id === ref) ?? layout.boxes.find((b) => b.tag.toLowerCase() === want && want !== "");
}

export function boxPart(box: HandBox): HandPart | undefined {
  return partOf(box.part);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function parsePart(v: unknown): PartRef | null {
  if (!isRecord(v)) return null;
  if (typeof v.id === "string") return partOf({ id: v.id }) ? { id: v.id } : null;
  const typed = v as unknown as PartRef;
  return isTyped(typed) && typedProblem(typed) === null ? cleanTyped(typed) : null;
}

function parseBox(v: unknown): HandBox | null {
  if (!isRecord(v) || typeof v.id !== "string" || !num(v.xIn) || !num(v.yIn)) return null;
  const part = parsePart(v.part);
  if (!part) return null;
  const rack = isRecord(v.rack) && typeof v.rack.box === "string" && Number.isInteger(v.rack.u) && (v.rack.u as number) >= 1 ? { box: v.rack.box, u: v.rack.u as number } : undefined;
  return { id: v.id, tag: typeof v.tag === "string" ? v.tag.slice(0, 40) : "", part, xIn: v.xIn, yIn: v.yIn, ...(rack ? { rack } : {}), ...(v.byOthers === true ? { byOthers: true as const } : {}) };
}

/** A saved Sheet's `handLayout`, its damaged boxes left out; absent on every other Sheet. */
export function handLayoutField(value: Record<string, unknown>): { handLayout?: HandLayout } {
  const v = value.handLayout;
  if (!isRecord(v) || !HAND_KINDS.includes(v.kind as HandKind)) return {};
  const kind = v.kind as HandKind;
  const scale = HAND_SCALES.includes(v.scale as HandScale) ? (v.scale as HandScale) : DEFAULT_SCALE[kind];
  const boxes = Array.isArray(v.boxes) ? v.boxes.map(parseBox).filter((b): b is HandBox => b !== null) : [];
  const ids = new Set(boxes.map((b) => b.id));
  // A box whose rack is gone keeps its own spot.
  const closet = typeof v.closet === "string" && v.closet ? { closet: v.closet.slice(0, 80) } : {};
  return { handLayout: { kind, scale, boxes: boxes.map((b) => (b.rack && !ids.has(b.rack.box) ? withoutRack(b) : b)), ...closet } };
}

export function withoutRack(box: HandBox): HandBox {
  const { rack: _rack, ...rest } = box;
  return rest;
}

/**
 * Part numbers he has typed anywhere in the job (a hand layout's box, or a
 * wall box's model on Plot's own wall pages), once each, for the Stencil's
 * "Your parts" group: typed once, offered again everywhere.
 */
export function typedPartsOf(host: OverrideHost & { readonly sections: readonly { readonly sheets: readonly { readonly handLayout?: HandLayout }[] }[] }): HandTyped[] {
  const out = new Map<string, HandTyped>();
  for (const section of host.sections) for (const sheet of section.sheets) for (const box of sheet.handLayout?.boxes ?? []) if (isTyped(box.part)) out.set(box.part.partNumber.toLowerCase(), box.part);
  for (const [key, item] of Object.entries(overridesOf(host))) {
    const parts = gearKeyParts(key);
    if (parts?.prop !== "model" || !isModelPick(item.value) || "id" in item.value) continue;
    const t = item.value as TypedModel;
    const typed = cleanTyped({ partNumber: t.partNumber, maker: t.maker, description: t.description, widthIn: t.widthIn, heightIn: t.heightIn, units: t.units });
    if (!out.has(typed.partNumber.toLowerCase())) out.set(typed.partNumber.toLowerCase(), typed);
  }
  return [...out.values()];
}

export function isHandLayoutSheet(sheet: { readonly handLayout?: HandLayout }): boolean {
  return Boolean(sheet.handLayout);
}
