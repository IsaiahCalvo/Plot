import { ZOOM_STEP } from "./camera.ts";
import { createWheelRegimeLock } from "./wheel.ts";
import { screenMatrix } from "./screen-matrix.ts";

/**
 * The terminal editor's picture camera, the desk's gestures on a small
 * stage: Ctrl/Cmd + wheel or a trackpad pinch zooms about the cursor, a plain
 * wheel or two-finger scroll pans, dragging the paper pans (a terminal or a
 * wire end still drags itself), two fingers pinch, and a double-click fits.
 * The camera is the SVG's viewBox, so the drag code's getScreenCTM keeps
 * working, and it is kept per part and per view across the dialog's repaints.
 */

type Cam = { s: number; cx: number; cy: number };
type Box = { x: number; y: number; w: number; h: number };

const cams = new Map<string, Cam>();
let prefix = "";
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 24;
/** One button press or key: the desk's step, Survey's. */
const STEP = ZOOM_STEP;
/** Fit leaves this much paper round the drawing, as a share of its larger side. */
const PAD = 0.05;
/**
 * Fit never draws a small part larger than this many screen pixels to the inch: a camera's lone box filled the pane
 * with 25 px words, out of scale with the 12 px editor round it (Isaiah, 2026-11-17). At 200 the part's 6 pt name
 * reads at 17 px; the + button still zooms past it.
 */
const FIT_MAX_PX_PER_IN = 200;
const regime = createWheelRegimeLock();

const svgOf = (stage: HTMLElement): SVGSVGElement | null => stage.querySelector<SVGSVGElement>(":scope > svg");
const keyOf = (stage: HTMLElement): string => `${prefix}/${stage.dataset.teStage ?? ""}`;

function base(svg: SVGSVGElement): Box {
  const saved = svg.dataset.teBase?.split(" ").map(Number);
  if (saved?.length === 4) return { x: saved[0]!, y: saved[1]!, w: saved[2]!, h: saved[3]! };
  const vb = svg.viewBox.baseVal;
  // Words stacked up a wire can run past the drawing's own box: fit them too.
  let { x, y, width: w, height: h } = vb;
  try {
    const bb = svg.getBBox();
    if (bb.width > 0 && bb.height > 0) {
      const right = Math.max(x + w, bb.x + bb.width);
      const bottom = Math.max(y + h, bb.y + bb.height);
      x = Math.min(x, bb.x);
      y = Math.min(y, bb.y);
      w = right - x;
      h = bottom - y;
    }
  } catch {
    // Not rendered yet (no layout): the viewBox alone.
  }
  const pad = Math.max(w, h) * PAD;
  let box = { x: x - pad, y: y - pad, w: w + 2 * pad, h: h + 2 * pad };
  const screen = svg.getBoundingClientRect();
  if (!screen.width || !screen.height) return box;
  const scale = Math.min(screen.width / box.w, screen.height / box.h);
  if (scale > FIT_MAX_PX_PER_IN) {
    const grow = scale / FIT_MAX_PX_PER_IN;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    box = { x: cx - (box.w * grow) / 2, y: cy - (box.h * grow) / 2, w: box.w * grow, h: box.h * grow };
  }
  svg.dataset.teBase = `${box.x} ${box.y} ${box.w} ${box.h}`;
  return box;
}

function show(stage: HTMLElement): void {
  const svg = svgOf(stage);
  if (!svg) return;
  const b = base(svg);
  const cam = cams.get(keyOf(stage));
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  const w = cam ? b.w / cam.s : b.w;
  const h = cam ? b.h / cam.s : b.h;
  const x = cam ? cam.cx - w / 2 : b.x;
  const y = cam ? cam.cy - h / 2 : b.y;
  svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  stage.classList.toggle("is-zoomed", Boolean(cam));
  const pct = stage.querySelector<HTMLElement>("[data-te-zoom-pct]");
  if (pct) pct.textContent = cam ? `${Math.round(cam.s * 100)}%` : "Fit";
}

/** After each repaint: every stage back to its own camera. */
export function applyCameras(root: HTMLElement, id: string): void {
  prefix = id;
  root.querySelectorAll<HTMLElement>("[data-te-stage]").forEach(show);
}

function camOf(stage: HTMLElement, svg: SVGSVGElement): Cam {
  const b = base(svg);
  return cams.get(keyOf(stage)) ?? { s: 1, cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
}

function toSvg(svg: SVGSVGElement, x: number, y: number): DOMPoint {
  const m = screenMatrix(svg);
  return m ? new DOMPoint(x, y).matrixTransform(m.inverse()) : new DOMPoint(x, y);
}

export function zoomAt(stage: HTMLElement, factor: number, clientX?: number, clientY?: number): void {
  const svg = svgOf(stage);
  if (!svg) return;
  const r = stage.getBoundingClientRect();
  const px = clientX ?? r.left + r.width / 2;
  const py = clientY ?? r.top + r.height / 2;
  const before = toSvg(svg, px, py);
  const cam = camOf(stage, svg);
  cam.s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cam.s * factor));
  cams.set(keyOf(stage), cam);
  show(stage);
  const after = toSvg(svg, px, py);
  cam.cx += before.x - after.x;
  cam.cy += before.y - after.y;
  show(stage);
}

/** Move the view by screen pixels (a wheel's delta; a drag passes its negative). */
export function panBy(stage: HTMLElement, dxPx: number, dyPx: number): void {
  const svg = svgOf(stage);
  const m = screenMatrix(svg);
  if (!svg || !m || !m.a || !m.d) return;
  const cam = camOf(stage, svg);
  cam.cx += dxPx / m.a;
  cam.cy += dyPx / m.d;
  cams.set(keyOf(stage), cam);
  show(stage);
}

export function fitStage(stage: HTMLElement): void {
  cams.delete(keyOf(stage));
  show(stage);
}

export { MAX_ZOOM, MIN_ZOOM, STEP, regime };
