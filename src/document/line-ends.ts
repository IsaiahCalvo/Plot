import { type GridHead } from "./drawing-geometry.ts";
import { DEFAULT_ARROW_IN, defaultHeads, isHeadStyle, type Arrowheads, type HeadStyle, type Shape } from "./shapes.ts";

/**
 * What a Line or Arrow has at each end: Survey's Endings (LineEndingsPicker.jsx), its ten heads in its
 * order. The Line and Arrow tools each remember the ends they drew with last, as Survey's do.
 */
export type HeadChoice = "none" | HeadStyle;
export type LineEnds = { readonly start: HeadChoice; readonly end: HeadChoice };

export const HEAD_GRID: readonly { readonly value: "none" | "vShape" | GridHead; readonly label: string }[] = [
  { value: "none", label: "None" },
  { value: "slash", label: "Slash" },
  { value: "square", label: "Square" },
  { value: "vShape", label: "Open arrow" },
  { value: "rOpenArrow", label: "Reverse open arrow" },
  { value: "circle", label: "Circle" },
  { value: "closedArrow", label: "Closed arrow" },
  { value: "rClosedArrow", label: "Reverse closed arrow" },
  { value: "diamond", label: "Diamond" },
  { value: "butt", label: "Butt" },
];

export function isHeadChoice(value: unknown): value is HeadChoice {
  return value === "none" || isHeadStyle(value);
}

export function parseLineEnds(value: unknown): LineEnds | null {
  const ends = value as LineEnds | null | undefined;
  return ends && isHeadChoice(ends.start) && isHeadChoice(ends.end) ? { start: ends.start, end: ends.end } : null;
}

/** The tools that draw a line with two ends, and the ends each starts with. */
export const END_TOOLS: Readonly<Record<"line" | "arrow", LineEnds>> = {
  line: { start: "none", end: "none" },
  arrow: { start: "none", end: "vShape" },
};

export function startingEnds(tool: string): LineEnds | null {
  return tool === "line" || tool === "arrow" ? END_TOOLS[tool] : null;
}

export function headsOf(ends: LineEnds, sizeIn = DEFAULT_ARROW_IN): Arrowheads {
  return defaultHeads({
    start: ends.start !== "none",
    end: ends.end !== "none",
    sizeIn,
    ...(ends.start !== "none" ? { startStyle: ends.start } : {}),
    ...(ends.end !== "none" ? { endStyle: ends.end } : {}),
  });
}

/** Null for a mark with no two ends to dress, and for a lettered line, whose letters fill it end to end. */
export function endsOf(shape: Shape): LineEnds | null {
  const geom = shape.geom;
  if (geom.kind === "arrow") return { start: geom.heads.start ? geom.heads.startStyle ?? "solid" : "none", end: geom.heads.end ? geom.heads.endStyle ?? "solid" : "none" };
  return geom.kind === "line" && !shape.stroke.letters ? END_TOOLS.line : null;
}

/** A Line that takes a head is an Arrow from then on: the two differ by their ends alone. */
export function withEnds(shape: Shape, edit: Partial<LineEnds>): Shape {
  const was = endsOf(shape);
  const geom = shape.geom;
  if (!was || (geom.kind !== "line" && geom.kind !== "arrow")) return shape;
  const next = { ...was, ...edit };
  if (next.start === was.start && next.end === was.end) return shape;
  return { ...shape, geom: { ...geom, kind: "arrow", heads: headsOf(next, geom.kind === "arrow" ? geom.heads.sizeIn : undefined) } };
}
