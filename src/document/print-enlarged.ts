import type { Device } from "./device.ts";
import type { EnlargedPlan } from "./enlarged-plans.ts";
import { isLayerHidden, setLayerStateOn, isDeviceHidden, LAYER_VIEWS } from "./layers.ts";
import { viewFades } from "./layer-fade.ts";
import { ARCH_D_HEIGHT_PT, n, PT_PER_IN, type PdfPageBuilder } from "./pdf-write.ts";
import { drawDevices } from "./print-devices.ts";
import { SHAPE_TEXT_PT } from "./print-text.ts";
import { clipToViewport, roundedBoxPath } from "./print-shapes.ts";
import { drawGeneratedColumn } from "./print-typical-gen.ts";
import { viewNorthPrims } from "./plan-furniture.ts";
import { primsColumn, sheetCalloutPrims, titleBubblePrims, titleBubbleSpot } from "./view-callout.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import {
  planToPaper,
  sheetViewports,
  viewportOfPlan,
  viewportScaleLabel,
  viewportTitle,
  viewShows,
  VIEW_SCALE_GAP_IN,
  VIEW_SCALE_PT,
  VIEW_TITLE_GAP_IN,
  VIEW_TITLE_PT,
  type PlotViewport,
} from "./viewports.ts";

/** The frame's corner, smaller than the Viewport's 0.42 in: a detail box, not a sheet border. */
export const ENLARGED_RADIUS_IN = 0.12;
const EDGE_IN = 0.014;

type DeviceDocument = Parameters<typeof drawDevices>[1];

/**
 * The plan under a view, drawn by print.ts's own plan code (the Underlay,
 * walls, Shapes and Pathways) for the Sheet it is given. print.ts passes it in
 * so this file does not import print.ts back.
 */
export type DrawPlanContent = (page: PdfPageBuilder, sheet: Sheet) => void;

/** The Sheet as one view sees it: its hidden layers off (AutoCAD's VP Freeze). */
export function sheetSeenBy(sheet: Sheet, vp: Pick<PlotViewport, "hiddenLayerIds">): Sheet {
  if (vp.hiddenLayerIds.length === 0) return sheet;
  const layerStates = vp.hiddenLayerIds.reduce((states, id) => setLayerStateOn(states, id, { hidden: true }), sheet.layerStates);
  return { ...sheet, layerStates };
}

/**
 * The Devices a view shows, moved to where they print in its frame, at their
 * own paper size, turned with the view. One Device is still one Device: this
 * is a picture for this page only, never written back.
 */
export function devicesInView(devices: readonly Device[], sheet: Sheet, vp: PlotViewport): Device[] {
  const view = viewportBoxInches(sheet);
  const seen = sheetSeenBy(sheet, vp);
  return devices.flatMap((device) => {
    const p = device.placement;
    if (p.kind !== "placed" || p.sheetId !== sheet.id || isDeviceHidden(seen.layerStates, device) || !viewShows(vp, p)) return [];
    const at = planToPaper(vp, p);
    const turn = ((device.rotationDeg ?? 0) + vp.rotationDeg) % 360;
    // drawDevices adds the Viewport's corner back; take it off here.
    return [{ ...device, ...(turn ? { rotationDeg: turn } : {}), placement: { ...p, xIn: at.xIn - view.x, yIn: at.yIn - view.y } }];
  });
}

/** The G14 name, kept for its callers: the Devices one enlarged plan shows. */
export function devicesInEnlargedPlan(devices: readonly Device[], sheet: Sheet, plan: EnlargedPlan): Device[] {
  const index = (sheet.enlargedPlans ?? []).findIndex((item) => item.id === plan.id);
  return devicesInView(devices, sheet, viewportOfPlan(sheet, plan, index + 2));
}

/**
 * The page transform that draws the main plan (Viewport inches from the main
 * box's corner) into a view: paper' = mid + k R (paper - box - center). In PDF
 * points, y up, that is `S M S` with S the y flip (DESIGN.md, one renderer).
 */
export function viewportCm(sheet: Sheet, vp: PlotViewport): string {
  const box = viewportBoxInches(sheet);
  const a = (vp.rotationDeg * Math.PI) / 180;
  const c = Math.cos(a) * vp.k;
  const s = Math.sin(a) * vp.k;
  const mid = { x: vp.frame.xIn + vp.frame.widthIn / 2, y: vp.frame.yIn + vp.frame.heightIn / 2 };
  // t: paper' = M p + t, with p in main paper inches.
  const px = box.x + vp.center.xIn;
  const py = box.y + vp.center.yIn;
  const tx = mid.x - (c * px - s * py);
  const ty = mid.y - (s * px + c * py);
  const H = ARCH_D_HEIGHT_PT;
  // A = S M S = [[c, s], [-s, c]]; b = -A (0, H) + 72 S t + (0, H).
  const e = -s * H + PT_PER_IN * tx;
  const f = -c * H - PT_PER_IN * ty + H;
  return `${n(c)} ${n(-s)} ${n(s)} ${n(c)} ${n(e)} ${n(f)} cm`;
}

/** The frame's edge as a path: the rounded box, or the view's own shape with square corners. */
function framePath(page: PdfPageBuilder, vp: PlotViewport, mode: "W n" | "s" | "f"): void {
  if (vp.clip.kind === "polygon") {
    const [first, ...rest] = vp.clip.points;
    page.pathIn(first!, [...rest.map((to) => ({ kind: "L" as const, to })), { kind: "L" as const, to: first! }], mode === "W n" ? "W n" : mode);
    return;
  }
  roundedBoxPath(page, { x: vp.frame.xIn, y: vp.frame.yIn, w: vp.frame.widthIn, h: vp.frame.heightIn }, ENLARGED_RADIUS_IN, mode);
}

function drawTitle(page: PdfPageBuilder, sheet: Sheet, vp: PlotViewport, paper: "half" | "arch-d"): void {
  // A called-out view wears the callout's bubble left of its title (view-callout.ts).
  const bubble = titleBubblePrims(sheet, vp);
  if (bubble.length) drawGeneratedColumn(page, primsColumn(bubble, sheet.template.paper.widthIn, sheet.template.paper.heightIn), { x: 0, y: 0 });
  const x = vp.frame.xIn + (bubble.length ? titleBubbleSpot(vp).shiftIn : 0);
  const y = vp.frame.yIn + vp.frame.heightIn;
  const north = viewNorthPrims(sheet, vp, x);
  if (north.length) drawGeneratedColumn(page, primsColumn(north, sheet.template.paper.widthIn, sheet.template.paper.heightIn), { x: 0, y: 0 });
  page.textIn({ xIn: x, yIn: y + VIEW_TITLE_GAP_IN, text: viewportTitle(vp), sizePt: VIEW_TITLE_PT, font: "F2", color: "#111111" });
  page.textIn({ xIn: x, yIn: y + VIEW_SCALE_GAP_IN, text: viewportScaleLabel(vp, paper), sizePt: VIEW_SCALE_PT, font: "F1", color: "#111111" });
}

/** The plan inside a view's frame, through its transform, line weights kept. */
function drawThrough(page: PdfPageBuilder, sheet: Sheet, vp: PlotViewport, seen: Sheet, drawPlan: DrawPlanContent): void {
  page.save();
  page.raw(viewportCm(sheet, vp));
  const was = page.strokeScale;
  page.strokeScale = was * vp.k;
  try {
    drawPlan(page, seen);
  } finally {
    page.strokeScale = was;
    page.restore();
  }
}

/**
 * The key plan's view of the whole floor (key-plan-view.ts): white, then the
 * floor plan alone at the key's tiny scale, cut to the frame. Its frame,
 * outlines, hatch and numbers print over it as plan furniture.
 */
export function drawKeyView(page: PdfPageBuilder, sheet: Sheet, vp: PlotViewport, drawPlan: DrawPlanContent): void {
  const f = vp.frame;
  page.save();
  const corner = (xIn: number, yIn: number) => ({ kind: "L" as const, to: { xIn, yIn } });
  page.pathIn({ xIn: f.xIn, yIn: f.yIn }, [corner(f.xIn + f.widthIn, f.yIn), corner(f.xIn + f.widthIn, f.yIn + f.heightIn), corner(f.xIn, f.yIn + f.heightIn), corner(f.xIn, f.yIn)], "W n");
  page.fillRgb("#ffffff").rectIn(f.xIn, f.yIn, f.widthIn, f.heightIn, "f");
  drawThrough(page, sheet, vp, { ...sheet, shapes: [], pathways: [] }, drawPlan);
  page.restore();
}

/**
 * Words on the plan (room names, a closet's label) at their paper size inside a view, as Devices and lines
 * already are: through the view's zoom a closet label printed k times its size and "Snack Shop IDF" filled
 * and clipped the frame (Englewood Parks 20). Each word box shrinks by k about its middle, so it lands on
 * the same spot and prints at its own size. A picture for this page only, never written back.
 */
export function wordsAtPaperSize(sheet: Sheet, k: number): Sheet {
  if (!(k > 0) || Math.abs(k - 1) < 1e-9) return sheet;
  return {
    ...sheet,
    shapes: sheet.shapes.map((shape) => {
      const geom = shape.geom;
      if (geom.kind !== "text") return shape;
      const cx = geom.origin.xIn + geom.widthIn / 2;
      const cy = geom.origin.yIn + geom.heightIn / 2;
      const widthIn = geom.widthIn / k;
      const heightIn = geom.heightIn / k;
      return { ...shape, geom: { ...geom, sizePt: (geom.sizePt ?? SHAPE_TEXT_PT) / k, widthIn, heightIn, origin: { xIn: cx - widthIn / 2, yIn: cy - heightIn / 2 } } };
    }),
  };
}

/**
 * Every added view on the Sheet, over the main plan: a white frame, the plan
 * inside it at the view's scale and turn (the same plan code the main view
 * prints with), its Devices at paper size, the border, then its title and
 * scale under it, Schneider style.
 */
export function drawEnlargedPlans(page: PdfPageBuilder, document: DeviceDocument, sheet: Sheet, drawPlan: DrawPlanContent | null): void {
  // The Enlarged views Layer off: no added view, frame, title or callout prints.
  if (isLayerHidden(sheet.layerStates, LAYER_VIEWS)) return;
  // The callouts belong to the main plan: inside its clip, under the views.
  const callouts = sheetCalloutPrims(sheet);
  if (callouts.length) {
    const box = viewportBoxInches(sheet);
    page.save();
    clipToViewport(page, sheet);
    drawGeneratedColumn(page, primsColumn(callouts, box.w, box.h), box);
    page.restore();
  }
  for (const vp of sheetViewports(sheet).slice(1)) {
    const frame = { x: vp.frame.xIn, y: vp.frame.yIn, w: vp.frame.widthIn, h: vp.frame.heightIn };
    const seen = sheetSeenBy(sheet, vp);
    // This view's own Layer opacities (Rayon's view overrides) for its plan and Devices, then the page's back.
    const pageFades = page.layerFades;
    page.layerFades = viewFades(pageFades, vp.layerOpacity);
    page.partView = vp.id;
    page.save();
    framePath(page, vp, "W n");
    const words = wordsAtPaperSize(seen, vp.k);
    page.fillRgb("#ffffff").rectIn(frame.x, frame.y, frame.w, frame.h, "f");
    if (drawPlan) {
      page.save();
      page.raw(viewportCm(sheet, vp));
      // One rule for the main plan and every view: lines keep their token weight at any zoom.
      const was = page.strokeScale;
      page.strokeScale = was * vp.k;
      try {
        drawPlan(page, words);
      } finally {
        page.strokeScale = was;
      }
      page.restore();
    }
    const devices = devicesInView(document.devices, sheet, vp);
    // No Shapes: the frame's tags step off nothing but each other.
    if (devices.length > 0) drawDevices(page, { ...document, devices }, { ...seen, shapes: [], pathways: [] });
    page.restore();
    page.partView = "";
    page.layerFades = pageFades;
    page.save();
    page.strokeRgb("#111111").lineWidthIn(EDGE_IN).dashIn([]);
    framePath(page, vp, "s");
    page.restore();
    drawTitle(page, sheet, vp, (document as { readonly printPaper?: string }).printPaper === "ansiB" ? "half" : "arch-d");
  }
}
