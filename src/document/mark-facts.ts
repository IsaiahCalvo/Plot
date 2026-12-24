import type { Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { isLayerLocked } from "./layers.ts";

/**
 * What a drawn mark says about itself, as Survey's marks do (KAL-1001): who
 * drew it and when, its Subject and Note, and whether it is locked. None of it
 * prints. A mark from an older job has none of these, and shows none.
 */
export type MarkFacts = {
  /** The name of the person who drew it; absent when they had no account. */
  readonly by?: string;
  /** When it was drawn, in ms since 1970. */
  readonly at?: number;
  readonly subject?: string;
  readonly note?: string;
  /** Held in place: it can be picked and read, and nothing changes it until it is unlocked. */
  readonly locked?: true;
};

export const SUBJECT_MAX = 200;
export const NOTE_MAX = 4000;

function words(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function parseMarkFacts(value: unknown): MarkFacts {
  if (typeof value !== "object" || value === null) return {};
  const raw = value as Record<string, unknown>;
  const by = words(raw.by, 120);
  const subject = words(raw.subject, SUBJECT_MAX);
  const note = words(raw.note, NOTE_MAX);
  return {
    ...(by ? { by } : {}),
    ...(typeof raw.at === "number" && Number.isFinite(raw.at) && raw.at > 0 ? { at: raw.at } : {}),
    ...(subject ? { subject } : {}),
    ...(note ? { note } : {}),
    ...(raw.locked === true ? { locked: true as const } : {}),
  };
}

/** The mark with new words or a new lock; an empty word takes the field off. */
export function withMarkFacts(shape: Shape, edit: { readonly subject?: string; readonly note?: string; readonly locked?: boolean }): Shape {
  const { subject, note, locked, ...rest } = shape;
  const nextSubject = edit.subject === undefined ? subject : words(edit.subject, SUBJECT_MAX);
  const nextNote = edit.note === undefined ? note : words(edit.note, NOTE_MAX);
  const nextLocked = edit.locked === undefined ? locked : edit.locked;
  return {
    ...rest,
    ...(nextSubject ? { subject: nextSubject } : {}),
    ...(nextNote ? { note: nextNote } : {}),
    ...(nextLocked ? { locked: true as const } : {}),
  };
}

export function setMarkFactsOn(sheet: Sheet, shapeIds: readonly string[], edit: { readonly subject?: string; readonly note?: string; readonly locked?: boolean }): Sheet {
  const ids = new Set(shapeIds);
  const found = sheet.shapes.filter((shape) => ids.has(shape.id));
  if (found.length === 0) throw new Error("Pick an Annotation first.");
  if (edit.locked === undefined && found.some((shape) => shape.locked)) throw new Error(LOCKED_WORDS);
  return { ...sheet, shapes: sheet.shapes.map((shape) => (ids.has(shape.id) ? withMarkFacts(shape, edit) : shape)) };
}

export const LOCKED_WORDS = "That annotation is locked. Unlock it first.";

/** Every Sheet of `after` whose marks changed, with the Sheet as it was. */
function changedSheets(before: readonly Sheet[], after: readonly Sheet[]): [Sheet | undefined, Sheet][] {
  const was = new Map(before.map((sheet) => [sheet.id, sheet]));
  return after.flatMap((sheet): [Sheet | undefined, Sheet][] => {
    const old = was.get(sheet.id);
    return old?.shapes === sheet.shapes ? [] : [[old, sheet]];
  });
}

/** Anything a mark shows or does, apart from its lock, its words and who drew it. */
function sameMark(a: Shape, b: Shape): boolean {
  if (a === b) return true;
  const own = new Set(["locked", "subject", "note", "by", "at"]);
  const one = a as unknown as Record<string, unknown>;
  const two = b as unknown as Record<string, unknown>;
  return [...new Set([...Object.keys(one), ...Object.keys(two)])].every((key) => own.has(key) || one[key] === two[key]);
}

/**
 * Locked marks stay as they were through an edit, as Survey's do: the rest of a pick moves, and
 * they don't. Returns the Sheets to put back, and how many marks were held.
 */
export function heldMarks(before: readonly Sheet[], after: readonly Sheet[]): { readonly shapes: Map<string, readonly Shape[]>; readonly held: number } {
  const shapes = new Map<string, readonly Shape[]>();
  let held = 0;
  for (const [old, sheet] of changedSheets(before, after)) {
    const locked = old?.shapes.filter((shape) => shape.locked) ?? [];
    if (!old || locked.length === 0) continue;
    const now = new Map(sheet.shapes.map((shape) => [shape.id, shape]));
    const back = locked.filter((shape) => !now.has(shape.id) || !sameMark(shape, now.get(shape.id)!));
    if (back.length === 0) continue;
    held += back.length;
    const was = new Map(back.map((shape) => [shape.id, shape]));
    const next = sheet.shapes.map((shape) => was.get(shape.id) ?? shape);
    // One that was taken away goes back to its old place in the pile.
    for (const shape of back) if (!now.has(shape.id)) next.splice(Math.min(old.shapes.indexOf(shape), next.length), 0, shape);
    const same = next.length === old.shapes.length && next.every((shape, i) => shape === old.shapes[i]);
    shapes.set(sheet.id, same ? old.shapes : next);
  }
  return { shapes, held };
}

/** New marks take the name and the time they were made; a copy is new too. Same array back when none is new. */
export function stampNewMarks(before: readonly Sheet[], after: readonly Sheet[], who: { readonly by: string | null; readonly at: number }): Map<string, Shape[]> {
  const out = new Map<string, Shape[]>();
  for (const [old, sheet] of changedSheets(before, after)) {
    const had = new Set(old?.shapes.map((shape) => shape.id));
    if (sheet.shapes.every((shape) => had.has(shape.id))) continue;
    out.set(sheet.id, sheet.shapes.map((shape) => {
      if (had.has(shape.id)) return shape;
      const { by: _by, locked: _locked, ...rest } = shape;
      return { ...rest, ...(who.by ? { by: who.by } : {}), at: who.at };
    }));
  }
  return out;
}

/** A mark held by its own lock or by its Layer's: it can be picked, and nothing moves or changes it. */
export function isShapeLocked(sheet: { readonly layerStates?: Sheet["layerStates"] }, shape: Shape): boolean {
  return shape.locked === true || isLayerLocked(sheet.layerStates, shape.layerId);
}
