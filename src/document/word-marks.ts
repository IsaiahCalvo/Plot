/**
 * How a Text box's or Callout's words are marked, as Survey's text settings: italic, underline,
 * strikethrough, and a color of their own. Absent is off; with no color of their own a Text box's words
 * take its outline's color and a Callout's print navy, as they always have.
 */
export type WordMarks = {
  readonly italic?: true;
  readonly underline?: true;
  readonly strike?: true;
  /** The words' own color, #rrggbb. */
  readonly ink?: string;
};

/** A Callout's words with no color of their own: the Sheet's own text ink. */
export const CALLOUT_WORDS_INK = "#16324f";

const HEX = /^#[0-9a-f]{6}$/i;

export function parseWordMarks(value: { readonly italic?: unknown; readonly underline?: unknown; readonly strike?: unknown; readonly ink?: unknown }): WordMarks {
  return {
    ...(value.italic === true ? { italic: true as const } : {}),
    ...(value.underline === true ? { underline: true as const } : {}),
    ...(value.strike === true ? { strike: true as const } : {}),
    ...(typeof value.ink === "string" && HEX.test(value.ink) ? { ink: value.ink.toLowerCase() } : {}),
  };
}

/** What an edit says about the marks: false or null takes one off. */
export type WordMarksEdit = { readonly italic?: boolean; readonly underline?: boolean; readonly strike?: boolean; readonly ink?: string | null };

export function withWordMarks(now: WordMarks, edit: WordMarksEdit): WordMarks {
  return parseWordMarks({
    italic: edit.italic ?? now.italic,
    underline: edit.underline ?? now.underline,
    strike: edit.strike ?? now.strike,
    ink: edit.ink === undefined ? now.ink : edit.ink,
  });
}

/** The color the words print in. */
export function wordsInk(shape: { readonly geom: WordMarks & { readonly kind: string }; readonly stroke: { readonly color: string } }): string {
  return shape.geom.ink ?? (shape.geom.kind === "text" ? shape.stroke.color : CALLOUT_WORDS_INK);
}

export type WordRule = { readonly atIn: number; readonly thickIn: number };

/** Where the underline and the strikethrough of a line of this size run, down from its baseline, in inches (Arial's own numbers). */
export function wordRules(marks: WordMarks, sizePt: number): WordRule[] {
  const sizeIn = sizePt / 72;
  return [...(marks.underline ? [{ atIn: sizeIn * 0.106, thickIn: sizeIn * 0.073 }] : []), ...(marks.strike ? [{ atIn: -sizeIn * 0.259, thickIn: sizeIn * 0.05 }] : [])];
}
