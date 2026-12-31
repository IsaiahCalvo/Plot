import { LAYER_FIELD_MARKS, LAYER_PICTURES } from "./layers.ts";
import { geomBox, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The marks another app drew on a Sheet (KAL-1055), kept on the Sheet by Shape id (`Sheet.fieldMarks`). One that is
 * kept and no longer among the Sheet's Shapes was deleted by the designer, so the same file sent again doesn't bring
 * it back. How it looked is kept too: a red line drawn anew in the field since then is news.
 */
export type FieldMarkSeen = { readonly facts?: FieldFacts; /** The look Survey said, once it is taken here, and when its file was made. */ readonly taken?: FieldMarkTaken; readonly box: readonly [number, number, number, number]; readonly color: string; readonly text?: string; readonly look?: string };
export type FieldMarkTaken = { readonly said: string; readonly at: string };
/** What the field last said about the mark, its Note and Subject, and when its file was made if a person took them here. */
export type FieldFacts = { readonly note?: string; readonly subject?: string; readonly at?: string };
export type FieldMarksSeen = Readonly<Record<string, FieldMarkSeen>>;

const round = (value: number): number => Math.round(value * 1000) / 1000;

const some = (value: unknown): unknown => (typeof value === "number" ? round(value) : value || 0);

/** Its line, Fill, ends, bend and type in a few letters, so a change to any of them shows. */
function lookSeen({ stroke, fill, geom, turnDeg }: Shape): string {
  const { heads, head, mid, sizePt, weight, italic, underline, strike, align, valign, background } = geom as {
    readonly heads?: { readonly start?: boolean; readonly end?: boolean; readonly startStyle?: string; readonly endStyle?: string };
    readonly mid?: { readonly xIn: number; readonly yIn: number } | null;
  } & Readonly<Record<string, unknown>>;
  const paint = fill && fill.kind !== "none" ? fill as Readonly<Record<string, unknown>> : null;
  const words = JSON.stringify([
    some(stroke.weightIn), stroke.dash.map(round), some(stroke.opacity ?? 1), some(stroke.bumpIn),
    paint ? [paint.kind, paint.color, some(paint.opacity ?? 1)] : 0,
    heads ? [heads.start ? heads.startStyle ?? "solid" : 0, heads.end ? heads.endStyle ?? "solid" : 0] : some(head), mid ? 1 : 0,
    some(sizePt), weight === "regular" ? 0 : 1, some(italic), some(underline), some(strike), align === "left" ? 0 : some(align), some(valign), some(background), some(turnDeg),
  ]);
  let letters = 0x811c9dc5;
  for (const letter of words) letters = Math.imul(letters ^ letter.codePointAt(0)!, 0x01000193);
  return (letters >>> 0).toString(36);
}

function seenAs(shape: Shape): FieldMarkSeen {
  const { xIn, yIn, widthIn, heightIn } = geomBox(shape.geom);
  const text = "text" in shape.geom && typeof shape.geom.text === "string" ? shape.geom.text : shape.note ?? "";
  return { box: [round(xIn), round(yIn), round(widthIn), round(heightIn)], color: shape.stroke.color.toLowerCase(), ...(text ? { text } : {}), look: lookSeen(shape) };
}

function factsSeen(sheet: Sheet, shape: Shape, at?: string): { readonly facts?: FieldFacts } {
  const before = factsTaken(sheet, shape.id);
  if (before && !at) return { facts: before };
  const { note, subject } = shape;
  return note || subject || at ? { facts: { ...(note ? { note } : {}), ...(subject ? { subject } : {}), ...(at ? { at } : {}) } } : {};
}

/** The Sheet with these marks remembered, over how they looked before. */
export function withFieldMarksSeen(sheet: Sheet, shapes: readonly Shape[], taken?: Readonly<Record<string, FieldMarkTaken>>, factsAt?: string): Sheet {
  return { ...sheet, fieldMarks: { ...sheet.fieldMarks, ...Object.fromEntries(shapes.map((shape) => {
    const said = taken?.[shape.id] ?? markTaken(sheet, shape.id);
    return [shape.id, { ...seenAs(shape), ...(said ? { taken: said } : {}), ...factsSeen(sheet, shape, factsAt) }];
  })) } };
}

/** Only the field's Note and Subject were taken: how the field has the mark stays as it was, so what the designer changed on it still shows. */
export function withFieldWordsSeen(sheet: Sheet, shape: Shape, factsAt?: string): Sheet {
  const was = sheet.fieldMarks && Object.hasOwn(sheet.fieldMarks, shape.id) ? sheet.fieldMarks[shape.id] : undefined;
  if (!was) return withFieldMarksSeen(sheet, [shape], undefined, factsAt);
  const { text, ...look } = was;
  const said = "text" in shape.geom ? text : shape.note;
  return { ...sheet, fieldMarks: { ...sheet.fieldMarks, [shape.id]: { ...look, ...(said ? { text: said } : {}), ...factsSeen(sheet, shape, factsAt) } } };
}

/** What Survey said of this mark when it was last taken here. The next send tells Survey, so what the designer changed after that is the newer one there (KAL-1055). */
export const markTaken = (sheet: Sheet, id: string): FieldMarkTaken | undefined => (sheet.fieldMarks && Object.hasOwn(sheet.fieldMarks, id) ? sheet.fieldMarks[id]!.taken : undefined);

/** What the field last said about this mark. The next send tells Survey which of its words were taken here. */
export const factsTaken = (sheet: Sheet, id: string): FieldFacts | undefined => (sheet.fieldMarks && Object.hasOwn(sheet.fieldMarks, id) ? sheet.fieldMarks[id]!.facts : undefined);

/** The Sheet without these: the field deleted them itself, so one that comes again was put back there. */
export function withoutFieldMarksSeen(sheet: Sheet, ids: readonly string[]): Sheet {
  if (!sheet.fieldMarks || !ids.some((id) => Object.hasOwn(sheet.fieldMarks!, id))) return sheet;
  return { ...sheet, fieldMarks: Object.fromEntries(Object.entries(sheet.fieldMarks).filter(([id]) => !ids.includes(id))) };
}

/** A picture placed on the plan in the field. It sits on the Pictures Layer, beside the ones the designer placed. */
export const isFieldPicture = (sheet: Sheet, shape: Shape): shape is Shape & { readonly geom: Extract<Shape["geom"], { kind: "image" }> } =>
  shape.geom.kind === "image" && shape.layerId === LAYER_PICTURES && Boolean(sheet.fieldMarks && Object.hasOwn(sheet.fieldMarks, shape.id));

/** Whether another app drew this Shape: a red line, or a picture placed there. */
export const cameAsMark = (sheet: Sheet, shape: Shape): boolean => shape.layerId === LAYER_FIELD_MARKS || isFieldPicture(sheet, shape);

/** Whether the designer deleted this mark here. */
export const markDeletedHere = (sheet: Sheet, id: string): boolean => Boolean(sheet.fieldMarks && Object.hasOwn(sheet.fieldMarks, id)) && !sheet.shapes.some((shape) => shape.id === id);

/** Whether the designer deleted this very mark here, and the field hasn't changed it since. */
export function sameMarkDeletedHere(sheet: Sheet, shape: Shape): boolean {
  if (!markDeletedHere(sheet, shape.id)) return false;
  return looksAsSeen(sheet.fieldMarks![shape.id]!, shape);
}

function looksAsSeen(was: FieldMarkSeen, shape: Shape, near = 0.02): boolean {
  const now = seenAs(shape);
  return was.color === now.color && (was.text ?? "") === (now.text ?? "") && was.box.every((value, index) => Math.abs(value - now.box[index]!) <= near);
}

/** Whether the designer moved, recolored or reworded this mark, or gave it another look, since the field drew it. */
export const markChangedHere = (sheet: Sheet, shape: Shape): boolean => {
  const was = sheet.fieldMarks && Object.hasOwn(sheet.fieldMarks, shape.id) ? sheet.fieldMarks[shape.id] : undefined;
  // One kept before looks were has none to compare.
  return was !== undefined && (!looksAsSeen(was, shape) || (was.look !== undefined && was.look !== lookSeen(shape)));
};

/** Whether two forms of one mark sit, read or look otherwise. Words drawn anew from the field's file can sit a few points off. */
export const looksOther = (one: Shape, other: Shape): boolean => !looksAsSeen(seenAs(one), other, "text" in one.geom ? 0.1 : 0.02) || lookSeen(one) !== lookSeen(other);

/** Whether the designer deleted every Shape of this mark here: one mark can be several, a length and its reading. */
export function wholeMarkDeletedHere(sheet: Sheet, id: string): boolean {
  const its = (one: string): boolean => one === id || one.startsWith(`${id}:`);
  return Object.keys(sheet.fieldMarks ?? {}).some(its) && !sheet.shapes.some((shape) => its(shape.id));
}

function parseTaken(raw: unknown): { readonly taken?: FieldMarkTaken } {
  const { said, at } = (raw ?? {}) as Partial<Record<keyof FieldMarkTaken, unknown>>;
  return typeof said === "string" && said && typeof at === "string" && at ? { taken: { said, at } } : {};
}

function parseFacts(raw: unknown): { readonly facts?: FieldFacts } {
  const { note, subject, at } = (raw ?? {}) as Partial<Record<keyof FieldFacts, unknown>>;
  const kept = Object.fromEntries(Object.entries({ note, subject, at }).filter(([, one]) => typeof one === "string" && one)) as FieldFacts;
  return Object.keys(kept).length ? { facts: kept } : {};
}

export function parseFieldMarksSeen(raw: unknown): { readonly fieldMarks?: FieldMarksSeen } {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const kept = Object.entries(raw).flatMap(([id, one]): [string, FieldMarkSeen][] => {
    const { box, color, text, look, taken, facts } = (one ?? {}) as Partial<Record<keyof FieldMarkSeen, unknown>>;
    if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite) || typeof color !== "string") return [];
    return [[id, { box: box as unknown as FieldMarkSeen["box"], color, ...(typeof text === "string" && text ? { text } : {}), ...(typeof look === "string" && look ? { look } : {}), ...parseTaken(taken), ...parseFacts(facts) }]];
  });
  return kept.length ? { fieldMarks: Object.fromEntries(kept) } : {};
}
