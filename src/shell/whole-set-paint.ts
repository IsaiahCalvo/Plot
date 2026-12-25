import { screenRect, type BoardCam, type PageRect } from "./whole-set-layout.ts";

/**
 * The whole set's board, painted on one canvas the size of the window: every Sheet's paper and its picture
 * (set-pictures.ts). A frame of a zoom or a pan is one short paint, however many Sheets the job has.
 */

export type BoardLook = { readonly paper: string; readonly edge: string; readonly shade: string; readonly draftEdge: string; readonly gridInk: string };

/** The app's colors, read from its tokens; read again only when the theme changes. */
export function boardLook(el: HTMLElement): BoardLook {
  const style = getComputedStyle(el);
  // Dark pages turns the board over (view-looks.css), and a dark shade would come out as a light band.
  const turned = document.documentElement.dataset.darkPages === "on";
  const dark = document.documentElement.dataset.theme === "dark";
  return {
    paper: style.getPropertyValue("--paper").trim() || "#fff",
    gridInk: style.getPropertyValue("--page-grid-line").trim() || "transparent",
    draftEdge: style.getPropertyValue("--ink-faint").trim() || "#999",
    // --shadow-paper's hairline and its soft shade below, as flat steps: a real blur for each Sheet on each frame is dear.
    edge: turned ? "transparent" : dark ? "rgba(0,0,0,0.4)" : "rgba(0,0,0,0.12)",
    shade: turned ? "transparent" : dark ? "rgba(0,0,0,0.1)" : "rgba(0,0,0,0.016)",
  };
}

export type BoardPaint = {
  readonly rects: readonly PageRect[];
  readonly cam: BoardCam;
  readonly view: { readonly width: number; readonly height: number };
  readonly dpr: number;
  readonly look: BoardLook;
  /** The picture for a Sheet shown this many device px wide, or null while there is none. */
  picture(sheetId: string, neededPx: number): ImageBitmap | null;
  /** The Sheet draws itself under the canvas (its live page): leave its place clear. */
  live(sheetId: string): boolean;
  draft(sheetId: string): boolean;
  /** The Page grid and Paper, when on. `scale` is the page's device px in one px of its paper. */
  looks?(context: CanvasRenderingContext2D, sheetId: string, box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, scale: number): void;
};

export function sizeBoard(canvas: HTMLCanvasElement, width: number, height: number, dpr: number): void {
  const w = Math.max(1, Math.round(width * dpr));
  const h = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const css = [`${w / dpr}px`, `${h / dpr}px`];
  if (canvas.style.width !== css[0]) canvas.style.width = css[0]!;
  if (canvas.style.height !== css[1]) canvas.style.height = css[1]!;
}

export function paintBoard(context: CanvasRenderingContext2D, input: BoardPaint): void {
  const { dpr, cam, view, look } = input;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "medium";
  for (const rect of input.rects) {
    const s = screenRect(rect, cam);
    if (s.left > view.width + 20 || s.top > view.height + 20 || s.left + s.width < -20 || s.top + s.height < -20) continue;
    // Whole device px: an edge between two would blur the paper's hairline and shimmer as the board moves.
    const x = Math.round(s.left * dpr);
    const y = Math.round(s.top * dpr);
    const w = Math.max(1, Math.round((s.left + s.width) * dpr) - x);
    const h = Math.max(1, Math.round((s.top + s.height) * dpr) - y);
    context.fillStyle = look.shade;
    for (const spread of [2, 5, 9]) {
      const by = spread * dpr;
      context.fillRect(x - by, y - by + 3 * dpr, w + by * 2, h + by * 2);
    }
    context.fillStyle = look.edge;
    context.fillRect(x - 1, y - 1, w + 2, h + 2);
    if (input.live(rect.sheetId)) {
      context.clearRect(x, y, w, h);
      continue;
    }
    context.fillStyle = look.paper;
    context.fillRect(x, y, w, h);
    const draft = input.draft(rect.sheetId);
    const picture = input.picture(rect.sheetId, w);
    if (picture) {
      if (draft) context.globalAlpha = 0.6;
      context.drawImage(picture, x, y, w, h);
      context.globalAlpha = 1;
    }
    input.looks?.(context, rect.sheetId, { x, y, w, h }, w / rect.w);
    if (draft) {
      // A draft, out of the set (slice 19): a dashed edge and a faded page.
      context.strokeStyle = look.draftEdge;
      context.lineWidth = Math.max(1, 1.5 * dpr * Math.min(1, cam.zoom * 4));
      context.setLineDash([4 * dpr, 3 * dpr]);
      const out = 2 * dpr;
      context.strokeRect(x - out, y - out, w + out * 2, h + out * 2);
      context.setLineDash([]);
    }
  }
}
