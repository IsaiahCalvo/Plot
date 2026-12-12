import { boldWidthIn, regularWidthIn, wrapRegularText } from "../print-text.ts";

/**
 * A riser Sheet as plain items in Viewport inches. The desk paints them as
 * SVG and the Issue writes them to the PDF, so screen and paper agree. An
 * item that stands for real cables carries `trace`: the group of Devices or
 * the backbone it was drawn from.
 */

export type RiserTrace =
  | { readonly kind: "group"; readonly key: string }
  /** `under`: the closet whose box the words sit beneath, so they travel with it when the box is dragged. */
  | { readonly kind: "backbone"; readonly id: string; readonly under?: string }
  | { readonly kind: "closet"; readonly id: string };

/** A straight run to a point, or a cubic curve through two controls. Inches. */
export type RiserSegment =
  | { readonly kind: "L"; readonly x: number; readonly y: number }
  | { readonly kind: "C"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number; readonly x: number; readonly y: number };

export type RiserItem =
  | { readonly kind: "line"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number; readonly widthPt: number; readonly trace?: RiserTrace; /** Dash and gap, inches: a wireless link. */ readonly dash?: readonly [number, number] }
  /** A run with rounded corners, Schneider's branch into a trunk. */
  | { readonly kind: "path"; readonly x: number; readonly y: number; readonly segments: readonly RiserSegment[]; readonly widthPt: number; readonly trace?: RiserTrace; readonly dash?: readonly [number, number] }
  | { readonly kind: "box"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly widthPt: number; readonly dash?: readonly [number, number]; readonly trace?: RiserTrace }
  | {
      readonly kind: "text";
      readonly x: number;
      readonly y: number;
      readonly text: string;
      readonly sizePt: number;
      readonly bold: boolean;
      readonly italic?: boolean;
      /** Characters [from, to) set small and raised: the "th" in "4th Floor". */
      readonly sup?: readonly [number, number];
      readonly anchor: "start" | "middle" | "end";
      readonly trace?: RiserTrace;
      /** A group label he can drag: the group's key. */
      readonly label?: string;
      /** A floor's name over its line: "building|floor", so a double-click finds the plan that names it. */
      readonly floor?: string;
    }
  /** Schneider's cable tick: a small ellipse across the line, its code beside it. */
  /** A cable tick, or with `dot` a filled junction dot where a feed joins a trunk that runs on both ways. */
  | { readonly kind: "tick"; readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number; readonly widthPt: number; readonly trace?: RiserTrace; readonly dot?: true };

export function textWidth(text: string, sizePt: number, bold = false): number {
  return bold ? boldWidthIn(text, sizePt) : regularWidthIn(text, sizePt);
}

/** Wrap a tag list at its commas first, so a tag range never splits mid-tag. */
export function wrapLabel(text: string, widthIn: number, sizePt: number): string[] {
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

/**
 * A group's first line, "To Card Readers (Typ. of 5):", wrapped before its
 * "(Typ. of 5):" so the count never splits as "(Typ." over "of 5):".
 */
export function wrapHead(text: string, widthIn: number, sizePt: number): string[] {
  if (regularWidthIn(text, sizePt) <= widthIn) return [text];
  const open = text.lastIndexOf(" (");
  if (open <= 0) return wrapLabel(text, widthIn, sizePt);
  return [...wrapLabel(text.slice(0, open), widthIn, sizePt), ...wrapLabel(text.slice(open + 1), widthIn, sizePt)];
}

export type TextOptions = { size: number; bold?: boolean; italic?: boolean; anchor?: "start" | "middle" | "end"; trace?: RiserTrace; sup?: readonly [number, number]; label?: string; floor?: string };

export function text(x: number, y: number, value: string, options: TextOptions): RiserItem {
  return {
    kind: "text",
    x,
    y,
    text: value,
    sizePt: options.size,
    bold: options.bold ?? false,
    anchor: options.anchor ?? "start",
    ...(options.italic ? { italic: true } : {}),
    ...(options.sup ? { sup: options.sup } : {}),
    ...(options.trace ? { trace: options.trace } : {}),
    ...(options.label ? { label: options.label } : {}),
    ...(options.floor ? { floor: options.floor } : {}),
  };
}

export function line(x1: number, y1: number, x2: number, y2: number, widthPt: number, trace?: RiserTrace): RiserItem {
  return { kind: "line", x1, y1, x2, y2, widthPt, ...(trace ? { trace } : {}) };
}

/**
 * A polyline whose inside corners are rounded with radius `r` (inches), the
 * way Schneider bends a branch into its trunk. Runs shorter than the radius
 * get a smaller bend.
 */
export function roundedPath(points: readonly (readonly [number, number])[], r: number, widthPt: number, trace?: RiserTrace): RiserItem {
  const k = 0.5523;
  const segments: RiserSegment[] = [];
  for (let at = 1; at < points.length; at += 1) {
    const [x0, y0] = points[at - 1]!;
    const [x1, y1] = points[at]!;
    const next = points[at + 1];
    if (!next) {
      segments.push({ kind: "L", x: x1, y: y1 });
      continue;
    }
    const [x2, y2] = next;
    const inLen = Math.hypot(x1 - x0, y1 - y0);
    const outLen = Math.hypot(x2 - x1, y2 - y1);
    const bend = Math.min(r, inLen / 2, outLen / 2);
    if (bend < 1e-6) {
      segments.push({ kind: "L", x: x1, y: y1 });
      continue;
    }
    const ux = (x1 - x0) / inLen;
    const uy = (y1 - y0) / inLen;
    const vx = (x2 - x1) / outLen;
    const vy = (y2 - y1) / outLen;
    const ax = x1 - ux * bend;
    const ay = y1 - uy * bend;
    const bx = x1 + vx * bend;
    const by = y1 + vy * bend;
    segments.push({ kind: "L", x: ax, y: ay });
    segments.push({ kind: "C", x1: ax + ux * bend * k, y1: ay + uy * bend * k, x2: bx - vx * bend * k, y2: by - vy * bend * k, x: bx, y: by });
  }
  const [sx, sy] = points[0]!;
  return { kind: "path", x: sx, y: sy, segments, widthPt, ...(trace ? { trace } : {}) };
}
