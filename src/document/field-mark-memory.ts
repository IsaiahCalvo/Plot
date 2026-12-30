import { geomBox, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The marks another app drew on a Sheet (KAL-1055), kept on the Sheet by Shape id (`Sheet.fieldMarks`). One that is
 * kept and no longer among the Sheet's Shapes was deleted by the designer, so the same file sent again doesn't bring
 * it back. How it looked is kept too: a red line drawn anew in the field since then is news.
 */
export type FieldMarkSeen = { readonly box: readonly [number, number, number, number]; readonly color: string; readonly text?: string };
export type FieldMarksSeen = Readonly<Record<string, FieldMarkSeen>>;

const round = (value: number): number => Math.round(value * 1000) / 1000;

function seenAs(shape: Shape): FieldMarkSeen {
  const { xIn, yIn, widthIn, heightIn } = geomBox(shape.geom);
  const text = "text" in shape.geom && typeof shape.geom.text === "string" ? shape.geom.text : shape.note ?? "";
  return { box: [round(xIn), round(yIn), round(widthIn), round(heightIn)], color: shape.stroke.color.toLowerCase(), ...(text ? { text } : {}) };
}

/** The Sheet with these marks remembered, over how they looked before. */
export function withFieldMarksSeen(sheet: Sheet, shapes: readonly Shape[]): Sheet {
  return { ...sheet, fieldMarks: { ...sheet.fieldMarks, ...Object.fromEntries(shapes.map((shape) => [shape.id, seenAs(shape)])) } };
}

/** The Sheet without these: the field deleted them itself, so one that comes again was put back there. */
export function withoutFieldMarksSeen(sheet: Sheet, ids: readonly string[]): Sheet {
  if (!sheet.fieldMarks || !ids.some((id) => Object.hasOwn(sheet.fieldMarks!, id))) return sheet;
  return { ...sheet, fieldMarks: Object.fromEntries(Object.entries(sheet.fieldMarks).filter(([id]) => !ids.includes(id))) };
}

/** Whether the designer deleted this mark here. */
export const markDeletedHere = (sheet: Sheet, id: string): boolean => Boolean(sheet.fieldMarks && Object.hasOwn(sheet.fieldMarks, id)) && !sheet.shapes.some((shape) => shape.id === id);

/** Whether the designer deleted this very mark here, and the field hasn't changed it since. */
export function sameMarkDeletedHere(sheet: Sheet, shape: Shape): boolean {
  if (!markDeletedHere(sheet, shape.id)) return false;
  return looksAsSeen(sheet.fieldMarks![shape.id]!, shape);
}

function looksAsSeen(was: FieldMarkSeen, shape: Shape): boolean {
  const now = seenAs(shape);
  return was.color === now.color && (was.text ?? "") === (now.text ?? "") && was.box.every((value, index) => Math.abs(value - now.box[index]!) <= 0.02);
}

/** Whether the designer moved, recolored or reworded this mark since the field drew it. */
export const markChangedHere = (sheet: Sheet, shape: Shape): boolean => {
  const was = sheet.fieldMarks && Object.hasOwn(sheet.fieldMarks, shape.id) ? sheet.fieldMarks[shape.id] : undefined;
  return was !== undefined && !looksAsSeen(was, shape);
};

/** Whether the designer deleted every Shape of this mark here: one mark can be several, a length and its reading. */
export function wholeMarkDeletedHere(sheet: Sheet, id: string): boolean {
  const its = (one: string): boolean => one === id || one.startsWith(`${id}:`);
  return Object.keys(sheet.fieldMarks ?? {}).some(its) && !sheet.shapes.some((shape) => its(shape.id));
}

export function parseFieldMarksSeen(raw: unknown): { readonly fieldMarks?: FieldMarksSeen } {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const kept = Object.entries(raw).flatMap(([id, one]): [string, FieldMarkSeen][] => {
    const { box, color, text } = (one ?? {}) as Partial<Record<keyof FieldMarkSeen, unknown>>;
    if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite) || typeof color !== "string") return [];
    return [[id, { box: box as unknown as FieldMarkSeen["box"], color, ...(typeof text === "string" && text ? { text } : {}) }]];
  });
  return kept.length ? { fieldMarks: Object.fromEntries(kept) } : {};
}
