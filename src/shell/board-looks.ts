import { getPaperOverlay, PAPER_NONE, paperOverlayVars } from "../vendor/survey-feel/paperOverlays.js";
import { loadPageGrid } from "../vendor/survey-feel/pageGrid.js";

/**
 * The View card's Page grid and Paper on the whole set's board (view-looks.css draws them on a Page of its own):
 * the same sizes in printed points, painted on the canvas over each Sheet's picture, so a zoom stays one short
 * paint however many Sheets there are.
 */
type Layer = { readonly img: HTMLImageElement; readonly repeat: string; readonly w: readonly [number, number]; readonly h: readonly [number, number]; readonly x: readonly [number, number]; readonly y: readonly [number, number] };

/** The narrowest step drawn as lines, in screen px; closer than this it is one even tint, as the eye sees it. */
const LEAST_STEP = 3;
/** The printed sheet starts this much of the drawing's width before it (view-looks.css). */
const SIDE = 0.01515;

let layers: Layer[] = [];
let layersOf = PAPER_NONE;

function paperLayers(ready: () => void): readonly Layer[] {
  const id = getPaperOverlay();
  if (id === layersOf) return layers;
  layersOf = id;
  layers = [];
  if (id === PAPER_NONE) return layers;
  const vars = paperOverlayVars(id);
  for (const n of [1, 2, 3]) {
    const url = /^url\("(.*)"\)$/.exec(vars[`--paper-${n}-img`] ?? "")?.[1];
    if (!url) continue;
    const of = (name: string): readonly [number, number] => [Number(vars[`--paper-${n}-${name}`]) || 0, (Number(vars[`--paper-${n}-${name}p`]) || 0) / 100];
    const img = new Image();
    img.addEventListener("load", ready);
    img.src = url;
    layers.push({ img, repeat: vars[`--paper-${n}-repeat`] ?? "no-repeat", w: of("w"), h: of("h"), x: of("x"), y: of("y") });
  }
  return layers;
}

/** One layer's box on a page, as CSS sizes and places a background (a percent place counts the room left over). Pure, for tests. */
export function layerBox(layer: Pick<Layer, "w" | "h" | "x" | "y">, pt: number, page: { readonly w: number; readonly h: number }): { x: number; y: number; w: number; h: number } {
  const w = Math.max(1, layer.w[0] * pt + layer.w[1] * page.w);
  const h = Math.max(1, layer.h[0] * pt + layer.h[1] * page.h);
  return { w, h, x: layer.x[0] * pt + layer.x[1] * (page.w - w), y: layer.y[0] * pt + layer.y[1] * (page.h - h) };
}

/** A tile drawn once at the size it shows; the last few sizes are kept, so a zoom does not make one for each Sheet. */
const tiles = new Map<string, HTMLCanvasElement>();
function tileOf(img: HTMLImageElement, w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}|${img.src}`;
  const had = tiles.get(key);
  if (had) return had;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
  if (tiles.size > 8) tiles.clear();
  tiles.set(key, canvas);
  return canvas;
}

export type BoardLooks = {
  /** Draws them on one page, its box in device px. `pt` is the device px in a printed point there; `gridPt` its grid step in points. */
  paint(context: CanvasRenderingContext2D, box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, pt: number, gridPt: number, hair: number): void;
};

/** What to paint now, or null when both are off. `ready` runs when a paper's picture has loaded. */
export function boardLooks(gridInk: string, ready: () => void): BoardLooks | null {
  const paper = paperLayers(ready).filter((layer) => layer.img.complete && layer.img.naturalWidth > 0);
  const grid = loadPageGrid();
  if (!grid && !paper.length) return null;
  return {
    paint(context, box, pt, gridPt, hair) {
      const left = box.x - box.w * SIDE;
      const page = { w: box.w * (1 + 2 * SIDE), h: box.h };
      context.save();
      context.beginPath();
      context.rect(box.x, box.y, box.w, box.h);
      context.clip();
      context.globalCompositeOperation = "multiply";
      for (const layer of paper) {
        const at = layerBox(layer, pt, page);
        if (layer.repeat === "no-repeat") {
          context.drawImage(layer.img, left + at.x, box.y + at.y, at.w, at.h);
          continue;
        }
        const w = Math.max(1, Math.round(Math.min(at.w, 2048)));
        const h = Math.max(1, Math.round(Math.min(at.h, 2048)));
        const pattern = context.createPattern(tileOf(layer.img, w, h), "repeat");
        if (!pattern) continue;
        pattern.setTransform(new DOMMatrix([at.w / w, 0, 0, at.h / h, left + at.x, box.y + at.y]));
        context.fillStyle = pattern;
        context.fillRect(box.x, box.y, box.w, box.h);
      }
      if (grid) {
        const step = gridPt * pt;
        context.fillStyle = gridInk;
        if (step < LEAST_STEP * hair) {
          context.globalAlpha = Math.min(1, (2 * hair) / Math.max(step, hair));
          context.fillRect(box.x, box.y, box.w, box.h);
        } else {
          for (let x = left; x < box.x + box.w; x += step) context.fillRect(Math.round(x), box.y, hair, box.h);
          for (let y = box.y; y < box.y + box.h; y += step) context.fillRect(box.x, Math.round(y), box.w, hair);
        }
      }
      context.restore();
    },
  };
}
