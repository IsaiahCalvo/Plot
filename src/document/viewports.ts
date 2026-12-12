import { scaleLabelOnPaper, standardScales } from "./scale.ts";
import { CANVAS_TO_11X17, canvasPt, sheetIn, TYPE } from "./paper-tokens.ts";

const CANVAS_PER_11X17 = 1 / CANVAS_TO_11X17;
import { enlargeFactor, planScaleOf, ENLARGED_CAPTION_IN, type EnlargedPlan } from "./enlarged-plans.ts";
import { drawingNumber, viewportBoxInches, type Sheet } from "./sheet.ts";
import { distanceToShape, fromUv, insideShape } from "./view-shape.ts";

/**
 * Several viewports on one Sheet (docs/ui/viewports/DESIGN.md). Each is a
 * window on the one plan, never a copy: a frame on the paper, the plan point
 * at its middle, a zoom (paper inches per Viewport inch), a turn, a lock and
 * the layers it hides. viewports[0] is the main view the template has always
 * drawn; the rest are stored in `Sheet.enlargedPlans` (the G14 field, kept by
 * name so every saved job opens unchanged).
 */

export type PaperRect = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };
export type PlanPoint = { readonly xIn: number; readonly yIn: number };

export type PlotViewport = {
  readonly id: string;
  /** 1 is the main view; "B01/2" is the first view added. */
  readonly number: number;
  /** "key": the key plan's view of the whole floor (key-plan-view.ts), worked out, never stored. */
  readonly kind: "main" | "enlarged" | "key";
  /** "" for the main view: its title is the title block's. */
  readonly title: string;
  readonly frame: PaperRect;
  readonly center: PlanPoint;
  /** Paper inches per Viewport inch: 1 for the main view. */
  readonly k: number;
  /** Its real scale, paper inches per real inch; null when the plan has none. */
  readonly paperInPerWorldIn: number | null;
  readonly rotationDeg: number;
  readonly locked: boolean;
  readonly hiddenLayerIds: readonly string[];
  /** How shown each Layer is in this view only (Rayon's view overrides); a Layer not in it shows at its own opacity. */
  readonly layerOpacity: Readonly<Record<string, number>>;
  /** The frame's outline: its box, or any closed shape inside the box (paper inches, view-shape.ts). */
  readonly clip: ViewClip;
  /** Its callout on the main plan (view-callout.ts), or null for none. The main view has none. */
  readonly callout: "box" | "cloud" | null;
};

export type ViewClip = { readonly kind: "rect" } | { readonly kind: "polygon"; readonly points: readonly PlanPoint[] };

export const MAIN_VIEWPORT_ID = "main";

export function mainViewport(sheet: Sheet): PlotViewport {
  const box = viewportBoxInches(sheet);
  return {
    id: MAIN_VIEWPORT_ID,
    number: 1,
    kind: "main",
    title: "",
    frame: { xIn: box.x, yIn: box.y, widthIn: box.w, heightIn: box.h },
    center: { xIn: box.w / 2, yIn: box.h / 2 },
    k: 1,
    paperInPerWorldIn: planScaleOf(sheet),
    rotationDeg: 0,
    locked: false,
    hiddenLayerIds: [],
    layerOpacity: {},
    clip: { kind: "rect" },
    callout: null,
  };
}

export function viewportOfPlan(sheet: Sheet, plan: EnlargedPlan, number: number): PlotViewport {
  return {
    id: plan.id,
    number,
    kind: "enlarged",
    title: plan.title,
    frame: { xIn: plan.xIn, yIn: plan.yIn, widthIn: plan.widthIn, heightIn: plan.heightIn },
    center: { xIn: plan.centerXIn, yIn: plan.centerYIn },
    k: enlargeFactor(sheet, plan),
    paperInPerWorldIn: planScaleOf(sheet) ? plan.paperInPerWorldIn : null,
    rotationDeg: plan.rotationDeg ?? 0,
    locked: plan.locked === true,
    hiddenLayerIds: plan.hiddenLayerIds ?? [],
    layerOpacity: plan.layerOpacity ?? {},
    callout: plan.callout ?? null,
    clip: plan.clip ? { kind: "polygon", points: fromUv(plan.clip, { xIn: plan.xIn, yIn: plan.yIn, widthIn: plan.widthIn, heightIn: plan.heightIn }) } : { kind: "rect" },
  };
}

/** Every view on the Sheet: the main one first, then the added ones in the order he added them. */
export function sheetViewports(sheet: Sheet): PlotViewport[] {
  return [mainViewport(sheet), ...(sheet.enlargedPlans ?? []).map((plan, index) => viewportOfPlan(sheet, plan, index + 2))];
}

export function findViewport(sheet: Sheet, id: string): PlotViewport | undefined {
  return sheetViewports(sheet).find((vp) => vp.id === id);
}

/** "B01/2". */
export function viewportRef(sheet: Pick<Sheet, "id">, vp: Pick<PlotViewport, "number">): string {
  return `${drawingNumber(sheet.id)}/${vp.number}`;
}

const rad = (deg: number): number => (deg * Math.PI) / 180;

function frameMid(vp: Pick<PlotViewport, "frame">): PlanPoint {
  return { xIn: vp.frame.xIn + vp.frame.widthIn / 2, yIn: vp.frame.yIn + vp.frame.heightIn / 2 };
}

/** A plan point (Viewport inches) to where the view draws it on the paper. */
export function planToPaper(vp: PlotViewport, p: PlanPoint): PlanPoint {
  const mid = frameMid(vp);
  const a = rad(vp.rotationDeg);
  const dx = (p.xIn - vp.center.xIn) * vp.k;
  const dy = (p.yIn - vp.center.yIn) * vp.k;
  return { xIn: mid.xIn + dx * Math.cos(a) - dy * Math.sin(a), yIn: mid.yIn + dx * Math.sin(a) + dy * Math.cos(a) };
}

/** A paper point inside the view's frame to the plan point it shows. */
export function paperToPlan(vp: PlotViewport, q: PlanPoint): PlanPoint {
  const mid = frameMid(vp);
  const a = rad(-vp.rotationDeg);
  const dx = q.xIn - mid.xIn;
  const dy = q.yIn - mid.yIn;
  return { xIn: vp.center.xIn + (dx * Math.cos(a) - dy * Math.sin(a)) / vp.k, yIn: vp.center.yIn + (dx * Math.sin(a) + dy * Math.cos(a)) / vp.k };
}

export function insidePaper(frame: PaperRect, q: PlanPoint, padIn = 0): boolean {
  return q.xIn >= frame.xIn - padIn && q.xIn <= frame.xIn + frame.widthIn + padIn && q.yIn >= frame.yIn - padIn && q.yIn <= frame.yIn + frame.heightIn + padIn;
}

/** The frame's outline on the paper, corner by corner: the box's four, or the shape's points. */
export function viewOutline(vp: Pick<PlotViewport, "frame" | "clip">): PlanPoint[] {
  if (vp.clip.kind === "polygon") return [...vp.clip.points];
  const f = vp.frame;
  return [
    { xIn: f.xIn, yIn: f.yIn },
    { xIn: f.xIn + f.widthIn, yIn: f.yIn },
    { xIn: f.xIn + f.widthIn, yIn: f.yIn + f.heightIn },
    { xIn: f.xIn, yIn: f.yIn + f.heightIn },
  ];
}

/** True when a paper point is inside the view's frame: its box, or its shape. */
export function insideView(vp: Pick<PlotViewport, "frame" | "clip">, q: PlanPoint, padIn = 0): boolean {
  if (!insidePaper(vp.frame, q, padIn)) return false;
  if (vp.clip.kind === "rect") return true;
  return insideShape(vp.clip.points, q) || (padIn > 0 && distanceToShape(vp.clip.points, q) <= padIn);
}

/** True when the view shows this plan point: inside its frame's box or shape. */
export function viewShows(vp: PlotViewport, p: PlanPoint, padIn = 0): boolean {
  return insideView(vp, planToPaper(vp, p), padIn * vp.k);
}

/**
 * The part of the plan the view shows, unturned: the frame's size over the
 * zoom, the turn swapping width and height at 90 and 270.
 */
export function viewportCrop(vp: PlotViewport): PaperRect {
  const turned = Math.round(vp.rotationDeg / 90) % 2 === 1;
  const w = (turned ? vp.frame.heightIn : vp.frame.widthIn) / vp.k;
  const h = (turned ? vp.frame.widthIn : vp.frame.heightIn) / vp.k;
  return { xIn: vp.center.xIn - w / 2, yIn: vp.center.yIn - h / 2, widthIn: w, heightIn: h };
}

/**
 * The Viewport camera (viewport-camera.ts) that shows this view inside its own
 * frame, turned as it prints: local = (xIn, yIn) + R(turn) (plan * zoom), so
 * the view's center lands on the frame's middle. Working inside a turned view
 * keeps it turned (DESIGN.md, 2026-10-06).
 */
export function viewportCamOf(vp: PlotViewport): { zoom: number; xIn: number; yIn: number; rotationDeg?: number } {
  const a = rad(vp.rotationDeg);
  const kx = vp.center.xIn * vp.k;
  const ky = vp.center.yIn * vp.k;
  const xIn = vp.frame.widthIn / 2 - (kx * Math.cos(a) - ky * Math.sin(a));
  const yIn = vp.frame.heightIn / 2 - (kx * Math.sin(a) + ky * Math.cos(a));
  return vp.rotationDeg ? { zoom: vp.k, xIn, yIn, rotationDeg: vp.rotationDeg } : { zoom: vp.k, xIn, yIn };
}

/** The view under a paper point: the topmost added view first, then the main view, else none. */
export function viewportAt(sheet: Sheet, q: PlanPoint): PlotViewport | null {
  const all = sheetViewports(sheet);
  for (const vp of all.slice(1).reverse()) if (insideView(vp, q)) return vp;
  return insidePaper(all[0]!.frame, q) ? all[0]! : null;
}

/** The views that show this plan point, the main one included. */
export function viewportsShowing(sheet: Sheet, p: PlanPoint): PlotViewport[] {
  return sheetViewports(sheet).filter((vp) => viewShows(vp, p));
}

/**
 * The view's title as Schneider titles a drawing inside the frame: Title
 * Case, a dash before the place ("Floor Plan - Floor 3", floor-plan.md).
 * A view bigger than the plan is an Enlarged Plan, a smaller one a Key Plan.
 */
export function viewportTitle(vp: PlotViewport): string {
  if (vp.kind === "main") return "";
  const name = vp.title.trim();
  if (/^(enlarged|key|partial)?\s*plan\b/i.test(name)) return name;
  const lead = vp.k < 0.999 ? "Key Plan" : vp.k > 1.001 ? "Enlarged Plan" : "Partial Plan";
  return name ? `${lead} - ${name}` : lead;
}

/** The line under the title: `1/4" = 1'-0"`, or "Not to scale" on a plan with no scale. */
/** True on the paper the set prints on (2026-10-04): 11x17 by default, Arch D 24/11 larger. */
export function viewportScaleLabel(vp: PlotViewport, paper: "half" | "arch-d" = "half"): string {
  return vp.paperInPerWorldIn ? scaleLabelOnPaper(vp.paperInPerWorldIn, paper) : "Not to scale";
}

/** Title 9.96 pt bold and scale 8.04 pt under it on 11x17, Schneider's drawing title sizes (README type table); canvas points. */
export const VIEW_TITLE_PT = canvasPt(TYPE.drawingTitle);
export const VIEW_SCALE_PT = canvasPt(TYPE.tbValue);
/** The title's baseline under the frame, and the scale line's under that, paper inches. */
export const VIEW_TITLE_GAP_IN = sheetIn(14);
export const VIEW_SCALE_GAP_IN = sheetIn(25);

/** Every standard architectural scale a view can take, smaller than the plan's too (a key view). */
export function viewportScaleChoices(): { label: string; paperInPerWorldIn: number }[] {
  return standardScales("architectural").map((scale) => ({ ...scale }));
}

/** "1/4"", "1/4" = 1'-0"", "3/16" or "1:48" to paper inches per real inch, or null: read as printed on 11x17, so 24/11 that in canvas inches (2026-10-04). */
export function parseViewScale(text: string): number | null {
  const t = text.trim().replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  const ratio = /^1\s*:\s*(\d+(?:\.\d+)?)$/.exec(t);
  if (ratio) return Number(ratio[1]) > 0 ? CANVAS_PER_11X17 / Number(ratio[1]) : null;
  const paper = /^(\d+(?:\.\d+)?|\d+\/\d+|\d+\s+\d+\/\d+)\s*"?(?:\s*=\s*1\s*'\s*-?\s*0?\s*"?)?$/.exec(t);
  if (!paper) return null;
  const inches = paper[1]!.split(/\s+/).reduce((sum, part) => {
    const [a, b] = part.split("/").map(Number);
    return sum + (b ? a! / b : a!);
  }, 0);
  return inches > 0 && inches <= 12 ? (inches / 12) * CANVAS_PER_11X17 : null;
}

/** How near an edge must come to snap, paper inches. */
export const VIEW_SNAP_IN = 0.12;
export const VIEW_GRID_IN = 0.125;

/**
 * Snap a frame being dragged: each of its edges and its middle line up with
 * the other views' and the main view's edges and middles within VIEW_SNAP_IN,
 * else it falls on the 1/8 in grid. Returns the frame and the lines it met,
 * so the desk can draw them.
 */
/** How hard a dragged frame snaps: the reach to another frame's line and the grid it falls on, paper inches. */
export type FrameSnap = { readonly tolIn: number; readonly gridIn: number };

/**
 * The snap for the paper as it stands on screen (`pxPerIn` screen px to a
 * paper inch). The reach is 6 screen px at every zoom, Survey's and
 * Drawboard's number (Survey snapGuides.js SNAP_DISTANCE_PX); it was 0.12
 * paper inches, so it tripled between Fit and 100%. The grid is the 1/8 in
 * grid, halved while a step is over 8 screen px, as Visio's variable grid
 * gets finer when you zoom in (Microsoft, "Change grid spacing and size":
 * "Variable grid lines change as you zoom"). At 100% the fixed grid moved a
 * frame in 12 px hops (drag audit, 2026-11-09).
 */
export function frameSnapAt(pxPerIn: number): FrameSnap {
  const scale = pxPerIn > 0 && Number.isFinite(pxPerIn) ? pxPerIn : 96;
  let gridIn = VIEW_GRID_IN;
  while (gridIn * scale > 8 && gridIn > VIEW_GRID_IN / 64) gridIn /= 2;
  return { tolIn: 6 / scale, gridIn };
}

export function snapFrame(frame: PaperRect, others: readonly PaperRect[], mode: "move" | "resize" = "move", snap: FrameSnap = { tolIn: VIEW_SNAP_IN, gridIn: VIEW_GRID_IN }): { frame: PaperRect; guides: { axis: "x" | "y"; at: number }[] } {
  const lines = (axis: "x" | "y") =>
    others.flatMap((o) => (axis === "x" ? [o.xIn, o.xIn + o.widthIn / 2, o.xIn + o.widthIn] : [o.yIn, o.yIn + o.heightIn / 2, o.yIn + o.heightIn]));
  const guides: { axis: "x" | "y"; at: number }[] = [];
  const snapAxis = (axis: "x" | "y", start: number, size: number): number => {
    const targets = lines(axis);
    // Resizing moves only the far edge; moving tries the near edge, the middle and the far edge.
    const probes = mode === "resize" ? [size] : [0, size / 2, size];
    let best: { shift: number; at: number } | null = null;
    for (const offset of probes) {
      for (const at of targets) {
        const shift = at - (start + offset);
        if (Math.abs(shift) <= snap.tolIn && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, at };
      }
    }
    if (best) {
      guides.push({ axis, at: best.at });
      return best.shift;
    }
    const edge = mode === "resize" ? start + size : start;
    return Math.round(edge / snap.gridIn) * snap.gridIn - edge;
  };
  const dx = snapAxis("x", frame.xIn, frame.widthIn);
  const dy = snapAxis("y", frame.yIn, frame.heightIn);
  const next = mode === "resize" ? { ...frame, widthIn: frame.widthIn + dx, heightIn: frame.heightIn + dy } : { ...frame, xIn: frame.xIn + dx, yIn: frame.yIn + dy };
  return { frame: next, guides };
}

/** Room a view's title and scale take under its frame, paper inches. */
export const VIEW_LABEL_IN = ENLARGED_CAPTION_IN;
