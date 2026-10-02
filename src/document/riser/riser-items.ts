import { boldWidthIn, regularWidthIn, wrapRegularText } from "../print-text.ts";

/**
 * A riser Sheet as plain items in Viewport inches. The desk paints them as
 * SVG and the Issue writes them to the PDF, so screen and paper agree. An
 * item that stands for real cables carries `trace`: the group of Devices or
 * the backbone it was drawn from.
 */

export type RiserTrace =
  | { readonly kind: "group"; readonly key: string }
  | { readonly kind: "backbone"; readonly id: string }
  | { readonly kind: "closet"; readonly id: string };

export type RiserItem =
  | { readonly kind: "line"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number; readonly weight: "thin" | "heavy"; readonly dashed?: boolean; readonly trace?: RiserTrace }
  | { readonly kind: "box"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly dashed: boolean; readonly trace?: RiserTrace }
  | { readonly kind: "text"; readonly x: number; readonly y: number; readonly text: string; readonly sizePt: number; readonly bold: boolean; readonly anchor: "start" | "middle" | "end"; readonly trace?: RiserTrace }
  /** Schneider's cable tick: a small ellipse on the line, the code beside it. */
  | { readonly kind: "tick"; readonly cx: number; readonly cy: number; readonly trace?: RiserTrace };

export const RISER_TEXT_PT = 9;
export const RISER_SMALL_PT = 7.5;
export const RISER_HEAD_PT = 11;
export const LINE_IN = (RISER_TEXT_PT / 72) * 1.35;

export function textWidth(text: string, sizePt: number, bold = false): number {
  return bold ? boldWidthIn(text, sizePt) : regularWidthIn(text, sizePt);
}

/** Wrap a group label at its commas first, so a tag range never splits mid-tag. */
export function wrapLabel(text: string, widthIn: number, sizePt = RISER_TEXT_PT): string[] {
  const pieces = text.split(/(?<=,) /);
  const lines: string[] = [];
  let line = "";
  for (const piece of pieces) {
    const next = line ? `${line} ${piece}` : piece;
    if (line && regularWidthIn(next, sizePt) > widthIn) {
      lines.push(line);
      line = piece;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.flatMap((one) => (regularWidthIn(one, sizePt) > widthIn ? wrapRegularText(one, widthIn, sizePt) : [one]));
}

export function text(x: number, y: number, value: string, options: { size?: number; bold?: boolean; anchor?: "start" | "middle" | "end"; trace?: RiserTrace } = {}): RiserItem {
  return { kind: "text", x, y, text: value, sizePt: options.size ?? RISER_TEXT_PT, bold: options.bold ?? false, anchor: options.anchor ?? "start", ...(options.trace ? { trace: options.trace } : {}) };
}

export function line(x1: number, y1: number, x2: number, y2: number, trace?: RiserTrace, weight: "thin" | "heavy" = "thin"): RiserItem {
  return { kind: "line", x1, y1, x2, y2, weight, ...(trace ? { trace } : {}) };
}

/** A labeled cable run: the line, a tick near `labelAt`, and the code text above it. */
export function cableRun(points: readonly (readonly [number, number])[], label: string, trace: RiserTrace, labelSide: "start" | "end" = "start"): RiserItem[] {
  const items: RiserItem[] = [];
  for (let at = 1; at < points.length; at += 1) {
    const [x1, y1] = points[at - 1]!;
    const [x2, y2] = points[at]!;
    items.push(line(x1, y1, x2, y2, trace));
  }
  const [ax, ay] = points[0]!;
  const [bx, by] = points[1] ?? points[0]!;
  const horizontal = Math.abs(by - ay) < 1e-6;
  const cx = horizontal ? ax + Math.sign(bx - ax || 1) * 0.18 : ax;
  const cy = horizontal ? ay : ay + Math.sign(by - ay || 1) * 0.18;
  items.push({ kind: "tick", cx, cy, trace });
  if (label) {
    const anchor = horizontal ? (bx >= ax ? "start" : "end") : labelSide;
    const tx = horizontal ? cx + (bx >= ax ? 0.1 : -0.1) : cx + (labelSide === "start" ? 0.1 : -0.1);
    items.push(text(tx, horizontal ? cy - 0.06 : cy + 0.04, label, { size: RISER_SMALL_PT, anchor, trace }));
  }
  return items;
}
