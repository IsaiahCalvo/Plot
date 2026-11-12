import type { Device, Stencil } from "./device.ts";
import { layerColor, LAYER_COLORS, LAYER_VIEW_CONES, type Layer } from "./layers.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { underlayPrints } from "./trace.ts";
import type { Typical } from "./typicals.ts";
import { shownPlacement } from "./underlay-clip.ts";
import { underlayDisplayOf } from "./underlay-display.ts";
import { cameraOptics } from "./view-cone-resolve.ts";

/**
 * The color of each camera's view cone. EDC's System Surveyor surveys, the
 * source of most camera plans (YMCA Camp Mason, Maria Varisco), color a cone
 * by its camera model, and give each sensor of a multi-lens camera a color of
 * its own, so views that overlap tell apart. Plot does the same while the
 * View cones Layer keeps its own color: the job's first model draws in that
 * color (a one-model job looks as it always did), each further model takes
 * the next color, and a multi-head camera's heads take the head colors. Once
 * he picks a color for the Layer, every cone is that color.
 */

type ColorDocument = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals?: readonly Typical[];
  readonly layers?: readonly Layer[];
};

/** One per camera model, in the order the models sort by name. The first is the Layer's own color. */
export const CONE_MODEL_COLORS: readonly string[] = [LAYER_COLORS[LAYER_VIEW_CONES]!, "#be185d", "#c2410c", "#6d28d9", "#a16207", "#2f6fde"];
/** One per head of a multi-lens camera, System Surveyor's order: green, blue, yellow, purple. */
export const CONE_HEAD_COLORS: readonly string[] = ["#15803d", "#2f6fde", "#b7791f", "#7c3aed"];

const modelOrder = new WeakMap<readonly Device[], { typicals: unknown; order: Map<string, number> }>();

function modelsOf(document: ColorDocument): Map<string, number> {
  const kept = modelOrder.get(document.devices);
  if (kept && kept.typicals === document.typicals) return kept.order;
  const names = new Set<string>();
  for (const device of document.devices) {
    if (device.placement.kind !== "placed") continue;
    const optics = cameraOptics(document as Parameters<typeof cameraOptics>[0], device);
    if (optics.kind === "lens") names.add(optics.product);
  }
  const order = new Map([...names].sort().map((name, index) => [name, index]));
  modelOrder.set(document.devices, { typicals: document.typicals, order });
  return order;
}

/** True while the Layer keeps its own color: cones then color by model and by head. */
export function coneColorsByModel(document: Pick<ColorDocument, "layers">): boolean {
  return layerColor(LAYER_VIEW_CONES, document.layers).toLowerCase() === LAYER_COLORS[LAYER_VIEW_CONES]!.toLowerCase();
}

/** A color for each of a camera's cone polygons (one per head, or one). */
export function coneColors(document: ColorDocument, device: Device, polygons: number): string[] {
  const own = layerColor(LAYER_VIEW_CONES, document.layers);
  if (!coneColorsByModel(document)) return Array.from({ length: polygons }, () => own);
  if (polygons > 1) return Array.from({ length: polygons }, (_, head) => CONE_HEAD_COLORS[head % CONE_HEAD_COLORS.length]!);
  const optics = cameraOptics(document as Parameters<typeof cameraOptics>[0], device);
  const index = optics.kind === "lens" ? (modelsOf(document).get(optics.product) ?? 0) : 0;
  return [CONE_MODEL_COLORS[index % CONE_MODEL_COLORS.length]!];
}

/** At or under this opacity a plan picture's edge no longer shows on paper. */
const SEEN_EDGE_OPACITY = 0.25;

/**
 * Where cones may draw, in the Viewport's own inches: the Viewport frame, and
 * the plan picture inside it when the Sheet shows one. A cone that ran past
 * the picture onto white paper looked like an error (Calvary Old Bridge B01
 * and B02, look pass 3). That holds for a photo, whose edge shows. A Faded
 * line drawing is white paper to its edge and past it, so the cut there was
 * a straight line through a cone for no reason the reader can see
 * (Noor-Ul-Iman C-1-02, look pass 8): its cones stop at the frame alone.
 */
export function coneClipBox(sheet: Sheet): { x: number; y: number; w: number; h: number } {
  const view = viewportBoxInches(sheet);
  const frame = { x: 0, y: 0, w: view.w, h: view.h };
  const underlay = sheet.viewport.underlay;
  const display = underlayDisplayOf(underlay);
  // A scan hidden or turned down to nearly nothing under traced Walls has no edge to see either (hub, St Leos, Nov 12).
  // A PDF plan in Color is a line drawing on white paper too (Color is how its home runs print navy): a cone cut
  // flat at its crop had no edge to explain it (hub, Clifton B02, 2026-11-12). A picture file in Color keeps the cut.
  if (!underlay) return frame;
  const paper = display.tone === "faded" || (display.tone === "color" && underlay.source.kind === "pdf");
  if (!underlayPrints(sheet) || paper || display.opacity <= SEEN_EDGE_OPACITY) return frame;
  const p = shownPlacement(underlay);
  const x = Math.max(0, p.xIn);
  const y = Math.max(0, p.yIn);
  const w = Math.min(view.w, p.xIn + p.widthIn) - x;
  const h = Math.min(view.h, p.yIn + p.heightIn) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : frame;
}
