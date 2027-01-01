import { bodyInsetIn, CALLOUT_HEAD_WEIGHT_IN, headSizeIn } from "./drawing-geometry.ts";
import type { HeadChoice } from "./line-ends.ts";
import { runShortOfEnd, type CalloutGeom, type HeadStyle, type Point } from "./shapes.ts";

/**
 * What a Callout's arrow has at its tip: Survey's six (Callout/types.js), in its order and words. Absent
 * is Filled, the head every Callout saved before has, at its own size.
 */
export type CalloutHead = Extract<HeadChoice, "none" | "solid" | "vShape" | "circle" | "square" | "butt">;

export const CALLOUT_HEADS: readonly { readonly value: CalloutHead; readonly label: string }[] = [
  { value: "none", label: "None" },
  { value: "solid", label: "Filled" },
  { value: "vShape", label: "Open" },
  { value: "circle", label: "Circle" },
  { value: "square", label: "Square" },
  { value: "butt", label: "Bar" },
];

export function isCalloutHead(value: unknown): value is CalloutHead {
  return CALLOUT_HEADS.some((head) => head.value === value);
}

export const calloutHeadWord = (head: CalloutHead): string => CALLOUT_HEADS.find((item) => item.value === head)!.label;

export const calloutHeadOf = (geom: Pick<CalloutGeom, "head">): CalloutHead => geom.head ?? "solid";

/** The Callout with that head; Filled is not stored. */
export function withCalloutHead(geom: CalloutGeom, head: CalloutHead): CalloutGeom {
  const { head: _was, ...rest } = geom;
  return head === "solid" ? rest : { ...rest, head };
}

/** One arrow as it is drawn: its line, stopped where the head starts, and the head. `run` goes from the tip. */
export function calloutArrow(geom: Pick<CalloutGeom, "head">, run: readonly Point[], strokeIn: number): { readonly line: readonly Point[]; readonly head: { readonly style: HeadStyle; readonly weightIn: number } | null } {
  const style = calloutHeadOf(geom);
  if (style === "none") return { line: run, head: null };
  // Filled keeps the default arrow size; the others grow with the line, as on a Line or Arrow.
  if (style === "solid") return { line: run, head: { style, weightIn: CALLOUT_HEAD_WEIGHT_IN } };
  const lengthIn = Math.hypot(run[1]!.xIn - run[0]!.xIn, run[1]!.yIn - run[0]!.yIn);
  const inset = bodyInsetIn(style, strokeIn, headSizeIn({ weightIn: strokeIn, zoom: 1, lengthIn }), lengthIn);
  return { line: inset > 0 ? runShortOfEnd([...run].reverse(), inset).reverse() : run, head: { style, weightIn: strokeIn } };
}
