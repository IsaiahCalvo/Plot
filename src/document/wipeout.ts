import { isEllipse } from "./ellipse.ts";
import type { Point } from "./geom.ts";
import { isLayerLocked, LAYER_SHAPES, LAYER_WIPEOUTS } from "./layers.ts";
import type { Sheet } from "./sheet.ts";
import { UNDERLAY_PHOTO_LIFT, UNDERLAY_PHOTO_MUTE, underlayLevelsOf, underlayWashAlpha, type UnderlayDisplay } from "./underlay-display.ts";
import type { Shape } from "./shapes.ts";

/**
 * A Wipeout, AutoCAD's WIPEOUT (Noor-Ul-Iman add-on, shared gap S20): a
 * closed Shape that hides what is under it on the plan. A System Surveyor
 * aerial comes with the survey's old symbols, cones and callout boxes baked
 * into the picture; a Wipeout over each one, in the picture's own color
 * round it, lets Plot's symbols take their place.
 *
 * It is a plain Shape (a Rectangle, a closed Polyline or a Circle) with a
 * Solid fill and an outline that never prints, so it moves, copies, undoes
 * and deletes like any Shape. It paints under every other Shape, as AutoCAD
 * draws a wipeout at the back of the drawing order. The desk shows its frame
 * dashed and faint (AutoCAD WIPEOUTFRAME 2: shown, not plotted).
 */

/** The color of a Wipeout on a plan with no picture to match: the paper. */
export const WIPEOUT_PAPER = "#ffffff";

/** True for the closed kinds a Wipeout can be. */
export function canWipeout(shape: Shape): boolean {
  const geom = shape.geom;
  if (geom.kind === "polyline") return geom.closed && geom.points.length >= 3;
  return geom.kind === "rectangle" || geom.kind === "circle" || isEllipse(geom);
}

/** A Shape as a Wipeout: a Solid fill in `color`, an outline that does not print. */
export function asWipeout(shape: Shape, color: string): Shape {
  return {
    ...shape,
    // Off Annotations onto Wipeouts; a Shape he put on his own Layer stays there.
    layerId: shape.layerId === LAYER_SHAPES ? LAYER_WIPEOUTS : shape.layerId,
    wipeout: true,
    fill: { kind: "solid", color },
    stroke: { ...shape.stroke, opacity: 0 },
  };
}

/** Turn these Shapes on the Sheet into Wipeouts. Throws when one cannot be one. */
export function makeWipeoutsOn(sheet: Sheet, shapeIds: readonly string[], colors: Readonly<Record<string, string>> | string): Sheet {
  const wanted = new Set(shapeIds);
  if (wanted.size === 0) throw new Error("Pick a Rectangle, a closed Polyline or an Ellipse to make a Wipeout.");
  const found = sheet.shapes.filter((shape) => wanted.has(shape.id));
  if (found.length !== wanted.size) throw new Error("An Annotation to make a Wipeout of is gone.");
  if (found.some((shape) => isLayerLocked(sheet.layerStates, shape.layerId))) throw new Error("An Annotation's Layer is locked on this Page. Unlock it in Layers to make a Wipeout.");
  const bad = found.find((shape) => !canWipeout(shape));
  if (bad) throw new Error("A Wipeout is a Rectangle, a closed Polyline or an Ellipse.");
  const colorOf = (id: string): string => cleanColor(typeof colors === "string" ? colors : (colors[id] ?? WIPEOUT_PAPER));
  return { ...sheet, shapes: sheet.shapes.map((shape) => (wanted.has(shape.id) ? asWipeout(shape, colorOf(shape.id)) : shape)) };
}

function cleanColor(color: string): string {
  const hex = color.trim().replace(/^#/, "").toLowerCase();
  if (!/^[0-9a-f]{6}$/.test(hex)) throw new Error(`A Wipeout color is a hex code like ffffff, not "${color}".`);
  return `#${hex}`;
}

/** Shapes in paint order: Wipeouts first, at the back, the rest as drawn. */
export function wipeoutsFirst<T extends Pick<Shape, "wipeout">>(shapes: readonly T[]): T[] {
  return [...shapes.filter((shape) => shape.wipeout), ...shapes.filter((shape) => !shape.wipeout)];
}

/**
 * The plan's own color round an outline: the median of the picture's pixels on
 * a ring just outside its box, so the patch matches the roof or grass it sits
 * in rather than the mark it hides. `sample(u, v)` reads the picture at a share
 * of its width and height (0 to 1) and gives [r, g, b], or null off the picture.
 */
export function ringColor(box: { readonly u0: number; readonly v0: number; readonly u1: number; readonly v1: number }, sample: (u: number, v: number) => readonly [number, number, number] | null): string | null {
  const du = Math.max(0.002, (box.u1 - box.u0) * 0.08);
  const dv = Math.max(0.002, (box.v1 - box.v0) * 0.08);
  const u0 = box.u0 - du;
  const v0 = box.v0 - dv;
  const u1 = box.u1 + du;
  const v1 = box.v1 + dv;
  const r: number[] = [];
  const g: number[] = [];
  const b: number[] = [];
  const take = (u: number, v: number): void => {
    const px = sample(u, v);
    if (!px) return;
    r.push(px[0]);
    g.push(px[1]);
    b.push(px[2]);
  };
  const steps = 48;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    take(u0 + (u1 - u0) * t, v0);
    take(u0 + (u1 - u0) * t, v1);
    take(u0, v0 + (v1 - v0) * t);
    take(u1, v0 + (v1 - v0) * t);
  }
  if (r.length === 0) return null;
  const median = (list: number[]): number => list.sort((x, y) => x - y)[Math.floor(list.length / 2)]!;
  return `#${[median(r), median(g), median(b)].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

/** The box round a Shape's points, for `ringColor`, in Viewport inches. */
export function outlineBox(points: readonly Point[]): { x0: number; y0: number; x1: number; y1: number } {
  const xs = points.map((p) => p.xIn);
  const ys = points.map((p) => p.yIn);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** The plan's own color round a box (Viewport inches), from its decoded RGB pixels; null when there are none. */
export function planColorAround(sheet: Sheet, box: { x0: number; y0: number; x1: number; y1: number }, picture: { width: number; height: number; rgb: ArrayLike<number> } | null): string | null {
  const underlay = sheet.viewport.underlay;
  // A PDF plan's page comes in drawn to pixels (plan-pixels.ts), the whole page as the placement spans it.
  if (!underlay || !picture) return null;
  const p = underlay.placement;
  const uv = (x: number, y: number) => ({ u: (x - p.xIn) / p.widthIn, v: (y - p.yIn) / p.heightIn });
  const a = uv(box.x0, box.y0);
  const b = uv(box.x1, box.y1);
  return ringColor({ u0: a.u, v0: a.v, u1: b.u, v1: b.v }, (u, v) => {
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return null;
    const i = (Math.floor(v * picture.height) * picture.width + Math.floor(u * picture.width)) * 3;
    return [picture.rgb[i]!, picture.rgb[i + 1]!, picture.rgb[i + 2]!];
  });
}

/**
 * A color read off the plan's own file as it prints under the plan's tone: a Wipeout paints over the plan and is not
 * toned with it, so the raw color printed as a dark patch on a faded plan (blind test 2, job 03 bug 1: "87836c"
 * read off the aerial). The same steps Issue draws the plan with (print.ts, print-underlay-pdf.ts):
 * - Faded: a PDF, or a picture with Contrast, drops to its gray (the PDF Saturation blend's 0.3, 0.59, 0.11), stretches
 *   by the levels (Color Burn), then black lifts to Underlay Gray #7B8290 at 55% (Screen). A picture with no Contrast
 *   prints through a Decode array per channel: the same lift, no gray.
 * - Photo: 60% of the color goes to gray, then black lifts to 42%.
 * - Color: as the file has it.
 * Then the white wash of an opacity under 100%.
 */
export function printedPlanColor(display: UnderlayDisplay, kind: "pdf" | "image", color: string): string {
  const hex = color.replace(/^#/, "");
  let [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const gray = 0.3 * r + 0.59 * g + 0.11 * b;
  if (display.tone === "faded") {
    const levels = underlayLevelsOf(display);
    if (kind === "pdf" || levels > 0) {
      const c = levels > 0 ? Math.max(0, (gray - levels) / (1 - levels)) : gray;
      [r, g, b] = [c, c, c];
    }
    const lift = [0x7b, 0x82, 0x90].map((value) => 1 - 0.55 * (1 - value / 255));
    [r, g, b] = [r, g, b].map((c, i) => 1 - (1 - c) * (1 - lift[i]!)) as [number, number, number];
  } else if (display.tone === "photo") {
    [r, g, b] = [r, g, b].map((c) => {
      const muted = (1 - UNDERLAY_PHOTO_MUTE) * c + UNDERLAY_PHOTO_MUTE * gray;
      return 1 - (1 - muted) * (1 - UNDERLAY_PHOTO_LIFT);
    }) as [number, number, number];
  }
  const wash = underlayWashAlpha(display);
  return `#${[r, g, b].map((c) => Math.round(255 * (c * (1 - wash) + wash)).toString(16).padStart(2, "0")).join("")}`;
}
