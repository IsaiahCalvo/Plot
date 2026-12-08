import { pageScaleOf, scaleLabelOnPaper, scaleOfLabel, standardScales } from "./scale.ts";
import { printedScalesIn } from "./printed-scale.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * Enlarged plans (ledger G14): a second, zoomed Viewport on the same floor
 * plan, the way a set blows a closet up to 1/2" = 1'-0". Each one is a frame
 * on the Sheet's paper that shows a cropped part of the plan at its own scale,
 * with a caption under it ("Enlarged plan: IDF 2, 1/2" = 1'-0"").
 *
 * The frame is stored in paper inches; the part of the plan it shows is
 * stored as its middle, in the plan's own (Viewport) inches. The crop's size
 * follows from the frame and the zoom, so resizing the frame shows more of
 * the plan at the same scale, and the scale on the caption never lies.
 */
export type EnlargedPlan = {
  readonly id: string;
  /** What the caption names: "IDF 2 (2-14)", "Closet 2A". */
  readonly title: string;
  /** The Closet it shows, when he picked one. */
  readonly closetId?: string;
  /** Middle of the cropped plan, Viewport inches. */
  readonly centerXIn: number;
  readonly centerYIn: number;
  /** The frame on the paper, paper inches. */
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
  /** The enlarged plan's scale, paper inches per real inch (1/24 is 1/2" = 1'-0"). */
  readonly paperInPerWorldIn: number;
  /** Degrees clockwise the content turns inside the frame (viewports.ts). Absent: 0. */
  readonly rotationDeg?: number;
  /** True: the view's scale and the part of the plan it shows cannot change. */
  readonly locked?: true;
  /** Layers this view neither shows nor prints (AutoCAD's VP Freeze). Absent: none. */
  readonly hiddenLayerIds?: readonly string[];
  /**
   * How shown each Layer is in this view only, 0 to 1 (Rayon's view overrides): it takes the place of the
   * Layer's own opacity here, on the desk and in print. Absent, or a Layer not in it: the Layer's own opacity.
   */
  readonly layerOpacity?: Readonly<Record<string, number>>;
  /** The frame's shape when it is not a plain rectangle: points from 0 to 1 across the frame's box (view-shape.ts). Absent: the rectangle. */
  readonly clip?: readonly { readonly u: number; readonly v: number }[];
  /** A callout on the main plan around what this view shows (view-callout.ts): a box or a cloud. Absent: none. */
  readonly callout?: "box" | "cloud";
};

export type PlanRect = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };

/** 1/2" = 1'-0" on 11x17, in canvas inches (2026-10-04: a Drawing Scale reads true on 11x17). */
export const ENLARGED_DEFAULT_SCALE = (1 / 2 / 12) * (24 / 11);
/** How much bigger an enlarged plan draws when the floor plan has no scale. */
export const ENLARGED_FALLBACK_FACTOR = 4;
/** Room under the frame for the caption, paper inches. */
export const ENLARGED_CAPTION_IN = 0.5;
export const ENLARGED_MIN_IN = 1;

export class EnlargedPlanError extends Error {
  readonly name = "EnlargedPlanError";
}

/** The floor plan's own scale, paper inches per real inch, or null when nobody set one. */
export function planScaleOf(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  const stored = underlay ? pageScaleOf(underlay)?.paperInPerWorldIn : undefined;
  if (stored && stored > 0) return stored;
  // A typed scale is stated for 11x17 and kept as canvas inches, as the walls read it (scaleOfLabel); free
  // words ("Scale: 1/8" = 1'-0"") read the same way. It read the printed number, 24/11 too small, before.
  const words = sheet.viewport.drawingScale;
  const printed = words ? printedScalesIn(words)[0] : undefined;
  const typed = (words ? scaleOfLabel(words) : null) ?? (printed ? printed * (24 / 11) : undefined);
  return typed && typed > 0 ? typed : null;
}

/** How many times bigger the enlarged plan draws than the floor plan. */
export function enlargeFactor(sheet: Sheet, plan: Pick<EnlargedPlan, "paperInPerWorldIn">): number {
  const base = planScaleOf(sheet);
  if (!base) return ENLARGED_FALLBACK_FACTOR;
  // Under 1 is a view smaller than the plan, a key view (viewports.ts).
  return Math.max(0.05, plan.paperInPerWorldIn / base);
}

/** The part of the floor plan the frame shows, Viewport inches. */
export function enlargedCrop(sheet: Sheet, plan: EnlargedPlan): PlanRect {
  const k = enlargeFactor(sheet, plan);
  const widthIn = plan.widthIn / k;
  const heightIn = plan.heightIn / k;
  return { xIn: plan.centerXIn - widthIn / 2, yIn: plan.centerYIn - heightIn / 2, widthIn, heightIn };
}

/** A point on the floor plan (Viewport inches) to where it lands on the paper inside the frame. */
export function planToFrame(sheet: Sheet, plan: EnlargedPlan, point: { xIn: number; yIn: number }): { xIn: number; yIn: number } {
  const k = enlargeFactor(sheet, plan);
  const crop = enlargedCrop(sheet, plan);
  return { xIn: plan.xIn + (point.xIn - crop.xIn) * k, yIn: plan.yIn + (point.yIn - crop.yIn) * k };
}

export function insideCrop(crop: PlanRect, point: { xIn: number; yIn: number }, padIn = 0): boolean {
  return point.xIn >= crop.xIn - padIn && point.xIn <= crop.xIn + crop.widthIn + padIn && point.yIn >= crop.yIn - padIn && point.yIn <= crop.yIn + crop.heightIn + padIn;
}

/** The caption: "Enlarged plan: IDF 2, 1/2" = 1'-0"", or "not to scale" with no plan scale. */
/** The scale reads true on the paper the set prints on (2026-10-04): 11x17 by default, Arch D 24/11 larger. */
export function enlargedCaption(sheet: Sheet, plan: EnlargedPlan, paper: "half" | "arch-d" = "half"): string {
  const name = plan.title.trim() || "Closet";
  const scale = planScaleOf(sheet) ? scaleLabelOnPaper(plan.paperInPerWorldIn, paper) : "not to scale";
  return `Enlarged plan: ${name}, ${scale}`;
}

/** Scales an enlarged plan offers: the architectural ones bigger than the floor plan's. */
export function enlargedScaleChoices(sheet: Sheet): { label: string; paperInPerWorldIn: number }[] {
  const base = planScaleOf(sheet) ?? 0;
  return standardScales("architectural").filter((scale) => scale.paperInPerWorldIn > base * 1.0001).map((scale) => ({ ...scale }));
}

/** The paper area a frame and its caption must stay inside: the Viewport. */
export function enlargedBounds(sheet: Sheet): { x: number; y: number; w: number; h: number } {
  const box = viewportBoxInches(sheet);
  return { x: box.x + 0.15, y: box.y + 0.15, w: box.w - 0.3, h: box.h - 0.3 - ENLARGED_CAPTION_IN };
}

/** Keeps a frame on the paper, inside the Viewport, with room for its caption. */
export function clampFrame(sheet: Sheet, frame: PlanRect): PlanRect {
  const b = enlargedBounds(sheet);
  const widthIn = Math.min(Math.max(finite(frame.widthIn, "Width"), ENLARGED_MIN_IN), b.w);
  const heightIn = Math.min(Math.max(finite(frame.heightIn, "Height"), ENLARGED_MIN_IN), b.h);
  const xIn = Math.min(Math.max(finite(frame.xIn, "X"), b.x), b.x + b.w - widthIn);
  const yIn = Math.min(Math.max(finite(frame.yIn, "Y"), b.y), b.y + b.h - heightIn);
  return { xIn, yIn, widthIn, heightIn };
}

function finite(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new EnlargedPlanError(`${label} is not a number`);
  return value;
}

function parseOne(value: unknown): EnlargedPlan | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const nums = ["centerXIn", "centerYIn", "xIn", "yIn", "widthIn", "heightIn", "paperInPerWorldIn"] as const;
  if (typeof raw.id !== "string" || !raw.id || !nums.every((key) => typeof raw[key] === "number" && Number.isFinite(raw[key]))) return null;
  const num = (key: (typeof nums)[number]): number => raw[key] as number;
  if (!(num("widthIn") > 0 && num("heightIn") > 0 && num("paperInPerWorldIn") > 0)) return null;
  return {
    id: raw.id,
    title: typeof raw.title === "string" ? raw.title : "",
    ...(typeof raw.closetId === "string" && raw.closetId ? { closetId: raw.closetId } : {}),
    centerXIn: num("centerXIn"),
    centerYIn: num("centerYIn"),
    xIn: num("xIn"),
    yIn: num("yIn"),
    widthIn: num("widthIn"),
    heightIn: num("heightIn"),
    paperInPerWorldIn: num("paperInPerWorldIn"),
    ...(typeof raw.rotationDeg === "number" && Number.isFinite(raw.rotationDeg) && raw.rotationDeg % 360 !== 0 ? { rotationDeg: ((raw.rotationDeg % 360) + 360) % 360 } : {}),
    ...(raw.locked === true ? { locked: true as const } : {}),
    ...(Array.isArray(raw.hiddenLayerIds) && raw.hiddenLayerIds.some((id) => typeof id === "string")
      ? { hiddenLayerIds: raw.hiddenLayerIds.filter((id): id is string => typeof id === "string" && id.length > 0) }
      : {}),
    ...layerOpacityField(raw.layerOpacity),
    ...clipField(raw.clip),
    ...(raw.callout === "box" || raw.callout === "cloud" ? { callout: raw.callout } : {}),
  };
}

/** A view's own Layer opacities: Layer ids to 0 to 1, rounded to the percent. Anything else is dropped. */
export function cleanViewOpacity(value: unknown): Record<string, number> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!id || typeof raw !== "number" || !Number.isFinite(raw)) continue;
    out[id] = Math.round(Math.min(1, Math.max(0, raw)) * 100) / 100;
  }
  return out;
}

function layerOpacityField(value: unknown): { layerOpacity?: Readonly<Record<string, number>> } {
  const clean = cleanViewOpacity(value);
  return Object.keys(clean).length ? { layerOpacity: clean } : {};
}

/** A stored shape: three or more points inside the box; anything else reads as the rectangle. */
function clipField(value: unknown): { clip?: readonly { u: number; v: number }[] } {
  if (!Array.isArray(value) || value.length < 3) return {};
  const ok = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= -1e-6 && n <= 1 + 1e-6;
  const points = value.flatMap((p) => (typeof p === "object" && p !== null && ok((p as { u?: unknown }).u) && ok((p as { v?: unknown }).v) ? [{ u: (p as { u: number }).u, v: (p as { v: number }).v }] : []));
  return points.length === value.length ? { clip: points } : {};
}

/**
 * The Sheet's `enlargedPlans` as the .plt reads it. Absent (every job saved
 * before G14) reads as no field at all, so old jobs open and save unchanged;
 * a bad entry is dropped, not fatal.
 */
export function enlargedPlansField(value: unknown): { enlargedPlans?: readonly EnlargedPlan[] } {
  if (!Array.isArray(value)) return {};
  const plans = value.map(parseOne).filter((plan): plan is EnlargedPlan => plan !== null);
  return plans.length > 0 ? { enlargedPlans: plans } : {};
}
