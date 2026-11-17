import { fittedNotesHeightIn } from "../document/notes-fit.ts";
import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import { applyAction, type PlotDocument } from "../document/model.ts";
import { chooseNotesCorner, markBusy, markHard, type Occupancy } from "../document/notes-spot.ts";
import { shapePaintBox } from "../document/frame-hold.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { shownPlacement } from "../document/underlay-clip.ts";
import { stretchLuma, underlayDisplayOf, underlayLevelsOf, underlayLuma, underlayToneMatrix, type UnderlayTone } from "../document/underlay-display.ts";
import { viewObstacles } from "../document/view-spot.ts";
import { notesGrid, NOTES_ROOM_IN } from "../sheet/notes-spot.ts";
import { picturePixels } from "./picture-pixels.ts";
import { shownUnderlay, underlayPdfData } from "../document/plan-marks.ts";
import { readPdfDrawing, readPdfText, type PlanImagePixels } from "./plan-text.ts";

/**
 * Bughunt 22 (made by Claude, Isaiah may overrule): a set issued from `plot`
 * puts notes he never moved in the same blank corner the desk does. The desk
 * reads the floor plan's pixels (sheet/notes-settle.ts); here the plan PDF's
 * own lines, fills and words stand in for them, toned and faded as the desk
 * paints them, so a line the desk counts as ink counts here too. A picture
 * Underlay (a photo or a scan) is read pixel by pixel, cell by cell, as the
 * desk reads it (shared gap W2, Hazlet: the notes printed on the plan's own
 * title); one Plot can't decode leaves its Sheet's notes where they are.
 */

/** The desk's ink test: a pixel darker than this, over white paper, is ink (sheet/notes-spot.ts INK_LUMA). */
const INK_LUMA = 238;

/** The luma an RGB plan pixel paints at on the desk, toned and faded as the desk paints it. */
function lumaPainter(tone: UnderlayTone, opacity: number, levels = 0): (r: number, g: number, b: number) => number {
  const matrix = underlayToneMatrix(tone);
  const m = matrix ? matrix.split(/\s+/).map(Number) : null;
  return (r, g, b) => {
    if (m) {
      if (tone === "faded" && levels > 0) {
        // The plan's levels stretch first, as the desk paints it (underlay-display.ts).
        const gray = stretchLuma(underlayLuma(r, g, b) / 255, levels) * 255;
        [r, g, b] = [gray, gray, gray];
      }
      [r, g, b] = [0, 5, 10].map((k) => m[k]! * r + m[k + 1]! * g + m[k + 2]! * b + m[k + 4]! * 255) as [number, number, number];
    }
    return 255 - opacity * (255 - (0.299 * r + 0.587 * g + 0.114 * b));
  };
}

/** The luma a plan color paints at on the desk, toned and faded as the desk paints it. */
function paintedLuma(hex: string, tone: UnderlayTone, opacity: number, levels = 0): number {
  const n = Number.parseInt(hex.padEnd(6, "0").slice(0, 6), 16);
  return lumaPainter(tone, opacity, levels)((n >> 16) & 255, (n >> 8) & 255, n & 255);
}

type Clip = readonly [number, number, number, number];
type ToPaper = (x: number, y: number) => { x: number; y: number };
const meet = (a: Clip, b: Clip | undefined): Clip => (b ? [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])] : a);

/** Mark each cell a segment (page points) passes through inside its clip, sampled at a tenth of a cell. */
function markSegment(grid: Occupancy, at: ToPaper, perPt: number, a: readonly number[], b: readonly number[], clip: Clip, amount: number): void {
  if (![a[0], a[1], b[0], b[1]].every((v) => Number.isFinite(v))) return;
  const [ax, ay, bx, by] = [a[0]!, a[1]!, b[0]!, b[1]!];
  const steps = Math.min(4000, Math.max(1, Math.ceil((Math.hypot(bx - ax, by - ay) * perPt) / (grid.cellIn / 10))));
  for (let i = 0; i <= steps; i += 1) {
    const x = ax + ((bx - ax) * i) / steps;
    const y = ay + ((by - ay) * i) / steps;
    if (x < clip[0] || x > clip[2] || y < clip[1] || y > clip[3]) continue;
    const p = at(x, y);
    markBusy(grid, { xIn: p.x - 0.001, yIn: p.y - 0.001, widthIn: 0.002, heightIn: 0.002 }, amount);
  }
}

/** Mark a page box (points), cut to its clip. */
function markBox(grid: Occupancy, at: ToPaper, box: Clip, clip: Clip, amount: number): void {
  const [x0, y0, x1, y1] = meet(box, clip);
  if (!(x1 > x0 && y1 > y0)) return;
  const a = at(x0, y0);
  const b = at(x1, y1);
  markBusy(grid, { xIn: a.x, yIn: a.y, widthIn: b.x - a.x, heightIn: b.y - a.y }, amount);
}

/** The plan PDF's ink, in the grid's paper inches. False when the plan can't be read here. */
async function markPlanInk(grid: Occupancy, sheet: Sheet): Promise<boolean> {
  const underlay = sheet.viewport.underlay;
  if (!underlay || isLayerHidden(sheet.layerStates, underlay.layerId)) return true;
  if (underlay.source.kind === "image") return markPictureInk(grid, sheet);
  if (underlay.source.kind !== "pdf") return false;
  const view = viewportBoxInches(sheet);
  const p = underlay.placement;
  const sx = p.widthIn / underlay.source.width;
  const sy = p.heightIn / underlay.source.height;
  const at = (x: number, y: number) => ({ x: view.x + p.xIn + x * sx, y: view.y + p.yIn + y * sy });
  // Only what shows inside the Viewport counts; markBusy clips to the grid, which is the Viewport.
  const display = underlayDisplayOf(underlay);
  const ink = (hex: string) => paintedLuma(hex, display.tone, display.opacity, underlayLevelsOf(display)) < INK_LUMA;
  let bytes: Uint8Array;
  try {
    // The plan as it shows: with the Plan marks Layer off, the old set's marks are out of it on the desk and in
    // print, so their words and lines leave a corner blank here too (KAL-689, Bellmawr B06).
    bytes = await underlayPdfData(shownUnderlay(sheet) ?? underlay);
  } catch {
    return false;
  }
  const page = underlay.source.page;
  const drawing = await readPdfDrawing(bytes, page, { pixels: true });
  // The page's own edge clips everything, as the desk's canvas does; a clip path narrows it (its box).
  // A cropped plan shows only its boundary: the page's title block and notes outside it are not on the Sheet,
  // and counted as ink they filled corners that print blank (Clifton, a re-cropped plan).
  const crop = underlay.clip;
  const pageBox: Clip = crop ? [crop.x0, crop.y0, crop.x1, crop.y1] : [0, 0, underlay.source.width, underlay.source.height];
  const perPt = Math.max(sx, sy);
  for (const stroke of drawing.strokes) {
    if (!ink(stroke.color)) continue;
    const clip = meet(pageBox, stroke.clip);
    for (let i = 1; i < stroke.points.length; i += 1) markSegment(grid, at, perPt, stroke.points[i - 1]!, stroke.points[i]!, clip, 0.2);
  }
  for (const fill of drawing.fills) {
    if (!ink(fill.color)) continue;
    const xs = fill.points.map(([x]) => x).filter(Number.isFinite);
    const ys = fill.points.map(([, y]) => y).filter(Number.isFinite);
    if (xs.length && ys.length) markBox(grid, at, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], meet(pageBox, fill.clip), 1);
  }
  // A picture in the PDF (a scanned or pasted floor plan) is read pixel by pixel, as the desk reads its canvas: as a
  // box it filled every corner it reached, and Bellmawr B06's notes printed bottom left while the desk set them in the
  // blank top left (KAL-689). One pdf.js can't decode still counts whole.
  const painter = lumaPainter(display.tone, display.opacity, underlayLevelsOf(display));
  for (const image of drawing.images) {
    if (image.pixels) markImageInk(grid, view, p, sx, sy, image.pixels, meet(pageBox, [image.x, image.y, image.x + image.w, image.y + image.h]), painter);
    else markBox(grid, at, [image.x, image.y, image.x + image.w, image.y + image.h], pageBox, 1);
  }
  const [text] = await readPdfText(bytes, [page]);
  for (const line of text?.lines ?? []) markBox(grid, at, [line.x, line.y - line.size, line.x + line.w, line.y + line.size * 0.2], pageBox, 0.3);
  return true;
}

/**
 * A PDF picture's ink, cell by cell, as the share of inked samples (sheet/notes-spot.ts readUnderlayInk): each sample
 * maps back to page points, then through the picture's matrix to its pixel, which is laid on white paper and toned as
 * the desk paints it. Only the part inside `clip` (page points) counts.
 */
function markImageInk(grid: Occupancy, view: { x: number; y: number; w: number; h: number }, p: { xIn: number; yIn: number }, sx: number, sy: number, img: PlanImagePixels, clip: Clip, luma: (r: number, g: number, b: number) => number): void {
  const [a, b, c, d, e, f] = img.m as [number, number, number, number, number, number];
  const det = a * d - b * c;
  if (!det || clip[2] <= clip[0] || clip[3] <= clip[1]) return;
  const step = grid.cellIn / SUB;
  const per = SUB * SUB;
  const lumaAt = (col: number, row: number): number => {
    const i = row * img.width + col;
    if (img.kind === 1) {
      const rowBytes = (img.width + 7) >> 3;
      const bit = (img.data[row * rowBytes + (col >> 3)]! >> (7 - (col & 7))) & 1;
      return bit ? luma(255, 255, 255) : luma(0, 0, 0);
    }
    const k = img.kind === 3 ? 4 : 3;
    const alpha = k === 4 ? img.data[i * 4 + 3]! / 255 : 1;
    // Laid on the white page first, as pdf.js paints it on the desk's canvas.
    const over = (v: number) => 255 - alpha * (255 - v);
    return luma(over(img.data[i * k]!), over(img.data[i * k + 1]!), over(img.data[i * k + 2]!));
  };
  for (let r = 0; r < grid.rows; r += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      let inked = 0;
      for (let ky = 0; ky < SUB; ky += 1) {
        const yIn = grid.area.yIn + r * grid.cellIn + (ky + 0.5) * step;
        if (yIn < view.y || yIn > view.y + view.h) continue;
        const py = (yIn - view.y - p.yIn) / sy;
        if (py < clip[1] || py > clip[3]) continue;
        for (let kx = 0; kx < SUB; kx += 1) {
          const xIn = grid.area.xIn + col * grid.cellIn + (kx + 0.5) * step;
          if (xIn < view.x || xIn > view.x + view.w) continue;
          const px = (xIn - view.x - p.xIn) / sx;
          if (px < clip[0] || px > clip[2]) continue;
          // Page point to the picture's unit square, then to its pixel (row 0 at the top, v = 1).
          const u = (d * (px - e) - c * (py - f)) / det;
          const v = (a * (py - f) - b * (px - e)) / det;
          if (u < 0 || u >= 1 || v <= 0 || v > 1) continue;
          if (lumaAt(Math.min(img.width - 1, Math.floor(u * img.width)), Math.min(img.height - 1, Math.floor((1 - v) * img.height))) < INK_LUMA) inked += 1;
        }
      }
      if (inked === 0) continue;
      const cell = r * grid.cols + col;
      grid.busy[cell] = Math.max(grid.busy[cell]!, inked / per);
    }
  }
}

/** The narrowest a list is made to fit a column of blank paper: under this its lines break every few words. */
const NARROW_MIN_IN = 3.2;

/** Samples per cell side, as the desk reads its canvas (sheet/notes-spot.ts SUB). */
const SUB = 8;

/** A picture plan's ink, cell by cell, as the share of inked samples (sheet/notes-spot.ts readUnderlayInk). */
async function markPictureInk(grid: Occupancy, sheet: Sheet): Promise<boolean> {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "image") return false;
  let bytes: Uint8Array;
  try {
    bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
  } catch {
    return false;
  }
  const picture = await picturePixels(underlay.source.mimeType, bytes);
  if (!picture) return false;
  const view = viewportBoxInches(sheet);
  const p = underlay.placement;
  const shown = shownPlacement(underlay);
  // A photo (an aerial) is all plan, light roofs and roads too: its whole box is busy, so the list goes on blank paper
  // (Varisco, shared.md S21-11/S36). A scanned floor plan is mostly white paper and reads pixel by pixel as before.
  if (isPhoto(picture)) {
    markBusy(grid, { xIn: view.x + Math.max(0, shown.xIn), yIn: view.y + Math.max(0, shown.yIn), widthIn: Math.min(view.w, shown.xIn + shown.widthIn) - Math.max(0, shown.xIn), heightIn: Math.min(view.h, shown.yIn + shown.heightIn) - Math.max(0, shown.yIn) }, 1);
    return true;
  }
  // The desk draws the picture at its opacity and reads it off the canvas; the tone filter is CSS it does not see.
  const opacity = underlayDisplayOf(underlay).opacity;
  const step = grid.cellIn / SUB;
  const per = SUB * SUB;
  for (let r = 0; r < grid.rows; r += 1) {
    for (let c = 0; c < grid.cols; c += 1) {
      let inked = 0;
      for (let sy = 0; sy < SUB; sy += 1) {
        const yIn = grid.area.yIn + r * grid.cellIn + (sy + 0.5) * step;
        // Only the Viewport's window shows the plan.
        if (yIn < view.y || yIn > view.y + view.h) continue;
        // Nor does the part a crop hides.
        if (yIn < view.y + shown.yIn || yIn > view.y + shown.yIn + shown.heightIn) continue;
        const v = (yIn - view.y - p.yIn) / p.heightIn;
        if (v < 0 || v >= 1) continue;
        const row = Math.floor(v * picture.height) * picture.width;
        for (let sx = 0; sx < SUB; sx += 1) {
          const xIn = grid.area.xIn + c * grid.cellIn + (sx + 0.5) * step;
          if (xIn < view.x || xIn > view.x + view.w) continue;
          if (xIn < view.x + shown.xIn || xIn > view.x + shown.xIn + shown.widthIn) continue;
          const u = (xIn - view.x - p.xIn) / p.widthIn;
          if (u < 0 || u >= 1) continue;
          const i = (row + Math.floor(u * picture.width)) * 3;
          const luma = 255 - opacity * (255 - (0.299 * picture.rgb[i]! + 0.587 * picture.rgb[i + 1]! + 0.114 * picture.rgb[i + 2]!));
          if (luma < INK_LUMA) inked += 1;
        }
      }
      if (inked === 0) continue;
      const cell = r * grid.cols + c;
      grid.busy[cell] = Math.max(grid.busy[cell]!, inked / per);
    }
  }
  return true;
}

/** Most of a scanned plan is near-white paper; a photo has little of it. Sampled on a coarse grid. */
function isPhoto(picture: { readonly width: number; readonly height: number; readonly rgb: ArrayLike<number> }): boolean {
  let white = 0;
  let seen = 0;
  const stepX = Math.max(1, Math.floor(picture.width / 80));
  const stepY = Math.max(1, Math.floor(picture.height / 80));
  for (let y = 0; y < picture.height; y += stepY) {
    for (let x = 0; x < picture.width; x += stepX) {
      const i = (y * picture.width + x) * 3;
      const luma = 0.299 * picture.rgb[i]! + 0.587 * picture.rgb[i + 1]! + 0.114 * picture.rgb[i + 2]!;
      if (luma > 235) white += 1;
      seen += 1;
    }
  }
  return seen > 0 && white / seen < 0.35;
}

/** Where an untouched notes list goes on this Sheet, or undefined to leave it. */
export async function headlessNotesSpot(document: PlotDocument, sheet: Sheet): Promise<{ xIn: number; yIn: number; widthIn?: number; heightIn?: number } | undefined> {
  const frame = sheet.notes;
  if (!frame || frame.placed !== false) return undefined;
  if (isLayerHidden(sheet.layerStates, frame.layerId) || isLayerLocked(sheet.layerStates, frame.layerId)) return undefined;
  const grid = notesGrid(sheet);
  if (!(await markPlanInk(grid, sheet))) return undefined;
  const view = viewportBoxInches(sheet);
  // What the desk reads off the page besides the plan: Shapes (walls, words), then the model's boxes.
  for (const shape of sheet.shapes) {
    if (isLayerHidden(sheet.layerStates, shape.layerId)) continue;
    const box = shapePaintBox(shape);
    markBusy(grid, { ...box, xIn: view.x + box.xIn, yIn: view.y + box.yIn });
  }
  for (const { box, amount, hard } of viewObstacles(document, { ...sheet, notes: null })) if (hard) markHard(grid, box); else if (amount >= 1) markBusy(grid, box, amount);
  const { box, crowded } = chooseNotesCorner(grid, { widthIn: frame.widthIn, heightIn: Math.max(frame.heightIn, NOTES_ROOM_IN) });
  if (crowded) {
    // No corner at its width: a wider, shorter list may fit a blank strip above or below the plan (Varisco's aerial
    // leaves 1 in of paper along its top, 14 in wide). Else it stays where it stands, as the desk leaves it.
    for (const times of [1.5, 2, 2.5, 3, 4]) {
      const widthIn = Math.min(view.w - 0.5, frame.widthIn * times);
      if (widthIn <= frame.widthIn) break;
      const heightIn = fittedNotesHeightIn({ ...frame, widthIn, manualHeight: false });
      const wide = chooseNotesCorner(grid, { widthIn, heightIn });
      if (!wide.crowded) return { xIn: wide.box.xIn, yIn: wide.box.yIn, widthIn, heightIn };
    }
    // Or a narrower, taller one: the column of paper between two parts of a plan, or beside the title block
    // (Clifton B01 placed again with no crop: 3 in of paper between the basement and the next floor).
    // Not under two thirds of its width: a thinner column breaks every few words and reads worse than a list
    // that crosses the plan's faint grid lines (Watchung B01, where a 2.6 in column took the top left).
    for (const times of [0.8, 0.65]) {
      const widthIn = Math.max(NARROW_MIN_IN, frame.widthIn * times);
      if (widthIn >= frame.widthIn) break;
      const heightIn = fittedNotesHeightIn({ ...frame, widthIn, manualHeight: false });
      if (heightIn > view.h) continue;
      const narrow = chooseNotesCorner(grid, { widthIn, heightIn });
      if (!narrow.crowded) return { xIn: narrow.box.xIn, yIn: narrow.box.yIn, widthIn, heightIn };
    }
    return undefined;
  }
  // Low on the sheet the list keeps its foot, high up its head, as the desk does.
  const low = view.y + view.h - (box.yIn + box.heightIn) < box.yIn - view.y;
  const next = { xIn: box.xIn, yIn: low ? box.yIn + box.heightIn - frame.heightIn : box.yIn };
  return Math.abs(next.xIn - frame.xIn) < 0.1 && Math.abs(next.yIn - frame.yIn) < 0.1 ? undefined : next;
}

/** The job with every untouched notes list moved to its blank corner, for a set printed from the command line. */
export async function settleNotesForIssue(document: PlotDocument): Promise<PlotDocument> {
  let next = document;
  for (const sheet of allSheets(document)) {
    const spot = await headlessNotesSpot(next, sheet).catch(() => undefined);
    if (spot?.widthIn !== undefined && spot.heightIn !== undefined) next = applyAction({ document: next, action: { type: "resizeNotes", sheetId: sheet.id, widthIn: spot.widthIn, heightIn: spot.heightIn, xIn: spot.xIn, yIn: spot.yIn } });
    else if (spot) next = applyAction({ document: next, action: { type: "moveNotes", sheetId: sheet.id, xIn: spot.xIn, yIn: spot.yIn, auto: true } });
  }
  return next;
}
