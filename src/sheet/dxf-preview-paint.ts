import type { DxfPath, DxfText, Pt } from "../document/dxf-geom.ts";
import type { DxfPlan } from "../document/dxf-read.ts";

/**
 * The DXF preview's pictures. Both sides share one frame, Page inches from
 * the Page's top left, so they line up and zoom together: the left is the
 * Page as it prints (the draft PDF, as Copy picture draws it), the right is
 * the file Plot is about to write, read back by Plot's own DXF reader.
 */

/** Where the view looks: the Page inch at the middle of the pane, and CSS pixels per Page inch. */
export type PreviewView = { cx: number; cy: number; ppi: number };
export type PaneSize = { readonly w: number; readonly h: number; readonly dpr: number };
/** A drawn part of the Page and the Page-inch box it covers. */
export type PagePicture = { readonly canvas: HTMLCanvasElement; readonly box: { x: number; y: number; w: number; h: number } };

/** The read-back file in Page inches, ready to draw at any zoom. */
export type DxfInk = { readonly paths: readonly DxfPath[]; readonly texts: readonly DxfText[] };

/** Helvetica's (and Arial's) capitals are 0.718 of the type size, as dxf-pdf-text.ts. */
const CAP = 0.718;

export function dxfInk(plan: DxfPlan, toPage: (x: number, y: number) => { xIn: number; yIn: number }, unitIn: number): DxfInk {
  const at = (p: Pt): Pt => {
    const q = toPage(p.x, p.y);
    return { x: q.xIn, y: q.yIn };
  };
  const paths = plan.paths.map((path) => ({ ...path, from: at(path.from), segs: path.segs.map((s) => ({ to: at(s.to), ...(s.c1 && s.c2 ? { c1: at(s.c1), c2: at(s.c2) } : {}) })) }));
  // Page y runs down, so a turn counterclockwise in the file is clockwise here.
  const texts = plan.texts.map((text) => ({ ...text, at: at(text.at), height: text.height * unitIn, wrap: text.wrap * unitIn, rotation: -text.rotation }));
  return { paths, texts };
}

/** Page inches to device pixels for a view, as a canvas transform. */
function viewTransform(view: PreviewView, size: PaneSize): [number, number, number, number, number, number] {
  const k = view.ppi * size.dpr;
  return [k, 0, 0, k, size.dpr * (size.w / 2 - view.cx * view.ppi), size.dpr * (size.h / 2 - view.cy * view.ppi)];
}

/** The pane's ground and the white Page, so both sides show the same sheet edge. */
export function paintGround(ctx: CanvasRenderingContext2D, view: PreviewView, size: PaneSize, paper: { w: number; h: number }, ground: string): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, size.w * size.dpr, size.h * size.dpr);
  ctx.setTransform(...viewTransform(view, size));
  // The paper is white in both modes: it is the Page, not the app (SUITE-RULES, what the theme never paints).
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, paper.w, paper.h);
}

export function paintPicture(ctx: CanvasRenderingContext2D, view: PreviewView, size: PaneSize, picture: PagePicture, alpha = 1): void {
  ctx.setTransform(...viewTransform(view, size));
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture.canvas, picture.box.x, picture.box.y, picture.box.w, picture.box.h);
  ctx.globalAlpha = 1;
}

/** Break a line into lines no wider than `width` pixels, at spaces. */
function wrapLine(line: string, width: number, measure: (s: string) => number): string[] {
  if (!(width > 0) || measure(line) <= width) return [line];
  const out: string[] = [];
  let current = "";
  for (const word of line.split(" ")) {
    const next = current ? `${current} ${word}` : word;
    if (current && measure(next) > width) {
      out.push(current);
      current = word;
    } else current = next;
  }
  if (current) out.push(current);
  return out;
}

function paintTexts(ctx: CanvasRenderingContext2D, texts: readonly DxfText[], view: PreviewView, size: PaneSize, ink: string): void {
  ctx.fillStyle = ink;
  for (const text of texts) {
    const cap = text.height * view.ppi * size.dpr;
    const px = cap / CAP;
    // Words under two pixels can't be read; skip them as the PDF reader skips its tiny ones.
    if (!(px >= 2) || !Number.isFinite(px)) continue;
    const x0 = size.dpr * (size.w / 2 + (text.at.x - view.cx) * view.ppi);
    const y0 = size.dpr * (size.h / 2 + (text.at.y - view.cy) * view.ppi);
    if (x0 < -4000 || y0 < -4000 || x0 > size.w * size.dpr + 4000 || y0 > size.h * size.dpr + 4000) continue;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(x0, y0);
    ctx.rotate(text.rotation);
    ctx.scale(text.widthFactor || 1, 1);
    ctx.font = `${px}px Arial, "Liberation Sans", Helvetica, sans-serif`;
    const measure = (s: string): number => ctx.measureText(s).width;
    const lines = text.lines.flatMap((line) => wrapLine(line, (text.wrap * view.ppi * size.dpr) / (text.widthFactor || 1), measure));
    const gap = text.spacing * cap;
    const tall = cap + (lines.length - 1) * gap;
    // The first baseline, measured up from the anchor (dxf-pdf-text.ts), then drawn with y down.
    const first = text.v === "top" ? -cap : text.v === "middle" ? tall / 2 - cap : text.v === "bottom" ? tall - cap : 0;
    lines.forEach((line, i) => {
      const w = measure(line);
      const x = text.h === "left" ? 0 : text.h === "center" ? -w / 2 : -w;
      ctx.fillText(line, x, -(first - i * gap));
    });
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** The file's lines, one pixel wide at every zoom, and its words. */
export function paintInk(ctx: CanvasRenderingContext2D, ink: DxfInk, view: PreviewView, size: PaneSize, color: string): void {
  ctx.setTransform(...viewTransform(view, size));
  ctx.strokeStyle = color;
  ctx.lineWidth = 1 / view.ppi;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const path of ink.paths) {
    ctx.moveTo(path.from.x, path.from.y);
    for (const s of path.segs) {
      if (s.c1 && s.c2) ctx.bezierCurveTo(s.c1.x, s.c1.y, s.c2.x, s.c2.y, s.to.x, s.to.y);
      else ctx.lineTo(s.to.x, s.to.y);
    }
    if (path.closed) ctx.closePath();
  }
  ctx.stroke();
  paintTexts(ctx, ink.texts, view, size, color);
}
