import { emptyOccupancy, markBusy, markHard, type Box, type Occupancy } from "../document/notes-spot.ts";
import { clipUv } from "../document/underlay-clip.ts";
import type { Underlay } from "../document/model.ts";
import { viewportBoxInches, type PlotLike, type Sheet } from "../document/sheet.ts";
import type { Device } from "../document/device.ts";
import { chooseViewSpot, clearViewSpot, viewObstacles, viewSpotGrid } from "../document/view-spot.ts";

/**
 * The desk's half of placing a Notes frame (critique 6: it landed on the
 * building). What is drawn is read off the Sheet as it shows now: the
 * Underlay's own pixels (a PDF's canvas or an image), and the boxes of the
 * Devices, Shapes, Walls, Markers, text and placed tables. The pure half,
 * `document/notes-spot.ts`, picks the box.
 */

/** Everything drawn on the paper that the frame must not cover, besides the Underlay's ink. */
export const DRAWN_ON_SHEET = [
  "[data-viewport-world] [data-device-id]",
  "[data-viewport-world] [data-shape-id]",
  "[data-viewport-world] [data-wall-id]",
  "[data-viewport-world] [data-opening-id]",
  "[data-viewport-world] [data-marker-id]",
  "[data-sheet-table]",
  "[data-sheet-view]",
].join(", ");

/** Pixels a little darker than paper count as ink; a PDF's white and a photo's sky do not. */
const INK_LUMA = 238;
/** Samples per cell side when reading the Underlay. */
const SUB = 8;

type Frame = { left: number; top: number; perIn: number };

function toPaper(rect: DOMRect, frame: Frame): Box {
  return {
    xIn: (rect.left - frame.left) / frame.perIn,
    yIn: (rect.top - frame.top) / frame.perIn,
    widthIn: rect.width / frame.perIn,
    heightIn: rect.height / frame.perIn,
  };
}

/** The Underlay's ink over the drawing area, cell by cell, as the fraction of inked samples. */
function readUnderlayInk(grid: Occupancy, frame: Frame, viewport: DOMRect, underlay: Underlay | null): void {
  const graphic = document.querySelector<HTMLCanvasElement | HTMLImageElement>("[data-underlay]");
  if (!graphic || (graphic instanceof HTMLImageElement && !graphic.complete)) return;
  const box = graphic.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return;
  const canvas = document.createElement("canvas");
  canvas.width = grid.cols * SUB;
  canvas.height = grid.rows * SUB;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return;
  const perPx = SUB / (grid.cellIn * frame.perIn);
  const originX = frame.left + grid.area.xIn * frame.perIn;
  const originY = frame.top + grid.area.yIn * frame.perIn;
  // Only what shows inside the Viewport's window counts: the rest is clipped away.
  pen.beginPath();
  pen.rect((viewport.left - originX) * perPx, (viewport.top - originY) * perPx, viewport.width * perPx, viewport.height * perPx);
  pen.clip();
  // A cropped plan shows only its boundary: the host's clip-path hides the rest, and drawImage would read the whole
  // page (job 171 B02: the page's hidden parts above the crop read as ink, so the desk moved the notes the Issue had
  // set on that blank paper, and the set read as changed after a look).
  if (underlay?.clip) {
    const r = clipUv(underlay);
    pen.beginPath();
    pen.rect((box.left + r.u0 * box.width - originX) * perPx, (box.top + r.v0 * box.height - originY) * perPx, (r.u1 - r.u0) * box.width * perPx, (r.v1 - r.v0) * box.height * perPx);
    pen.clip();
  }
  pen.globalAlpha = Number.parseFloat(getComputedStyle(graphic).opacity) || 1;
  try {
    pen.drawImage(graphic, (box.left - originX) * perPx, (box.top - originY) * perPx, box.width * perPx, box.height * perPx);
  } catch {
    return;
  }
  countInk(grid, pen);
}

/** What `pen` holds (SUB samples a cell side, over white paper) marked into the grid as each cell's share of ink. */
function countInk(grid: Occupancy, pen: CanvasRenderingContext2D): void {
  const canvas = pen.canvas;
  let pixels: Uint8ClampedArray;
  try {
    pixels = pen.getImageData(0, 0, canvas.width, canvas.height).data;
  } catch {
    // A tainted image cannot be read; its box alone then marks it.
    return;
  }
  const per = SUB * SUB;
  for (let r = 0; r < grid.rows; r += 1) {
    for (let c = 0; c < grid.cols; c += 1) {
      let inked = 0;
      for (let y = r * SUB; y < (r + 1) * SUB; y += 1) {
        for (let x = c * SUB; x < (c + 1) * SUB; x += 1) {
          const i = (y * canvas.width + x) * 4;
          const alpha = pixels[i + 3]! / 255;
          // Over white paper: what shows is the pixel mixed with white by its alpha.
          const luma = 255 - alpha * (255 - (0.299 * pixels[i]! + 0.587 * pixels[i + 1]! + 0.114 * pixels[i + 2]!));
          if (luma < INK_LUMA) inked += 1;
        }
      }
      const cell = r * grid.cols + c;
      grid.busy[cell] = Math.max(grid.busy[cell]!, inked / per);
    }
  }
}

/**
 * The ink of a floor plan the desk is not showing, off a picture of it (notes-settle-set.ts): the same sums as
 * readUnderlayInk, from the model's inches in place of what is on screen.
 */
export function markPlanPicture(grid: Occupancy, sheet: Sheet, underlay: Underlay, picture: CanvasImageSource, opacity: number): void {
  const canvas = document.createElement("canvas");
  canvas.width = grid.cols * SUB;
  canvas.height = grid.rows * SUB;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return;
  const perIn = SUB / grid.cellIn;
  const view = viewportBoxInches(sheet);
  const place = underlay.placement;
  const x = (view.x + place.xIn - grid.area.xIn) * perIn;
  const y = (view.y + place.yIn - grid.area.yIn) * perIn;
  const w = place.widthIn * perIn;
  const h = place.heightIn * perIn;
  pen.beginPath();
  pen.rect((view.x - grid.area.xIn) * perIn, (view.y - grid.area.yIn) * perIn, view.w * perIn, view.h * perIn);
  pen.clip();
  if (underlay.clip) {
    const r = clipUv(underlay);
    pen.beginPath();
    pen.rect(x + r.u0 * w, y + r.v0 * h, (r.u1 - r.u0) * w, (r.v1 - r.v0) * h);
    pen.clip();
  }
  pen.globalAlpha = opacity;
  pen.drawImage(picture, x, y, w, h);
  countInk(grid, pen);
}

/** Room a new list is given when Plot picks its corner: the heading and a few notes. */
export const NOTES_ROOM_IN = 1.6;

/** The drawing area a quarter inch in, so the notes never sit on the frame line (notes-snap.ts margin). */
export function notesGrid(sheet: Sheet): Occupancy {
  const view = viewportBoxInches(sheet);
  const inset = 0.25;
  return emptyOccupancy({ xIn: view.x + inset, yIn: view.y + inset, widthIn: view.w - inset * 2, heightIn: view.h - inset * 2 });
}

/**
 * Mark what the desk shows on the Sheet into `grid`: the Underlay's ink and
 * the boxes of everything `selectors` match. False when the desk is not
 * showing this Sheet.
 */
export function measureDrawn(sheet: Sheet, grid: Occupancy, selectors: string): boolean {
  if (typeof document === "undefined") return false;
  const desk = document.querySelector<HTMLElement>("[data-desk='sheet']");
  const paper = desk?.querySelector<HTMLElement>("[data-paper]");
  const viewportEl = desk?.querySelector<HTMLElement>("[data-viewport]");
  if (!desk || desk.dataset.sheetId !== sheet.id || !paper || !viewportEl) return false;
  const rect = paper.getBoundingClientRect();
  if (rect.width < 1) return false;
  const frame = { left: rect.left, top: rect.top, perIn: rect.width / sheet.template.paper.widthIn };
  // Read the plan where it prints, not where the Viewport's zoom shows it:
  // zoomed in, the architect's stamp was out of sight and the frame landed on
  // it (round 7 review). The world is put back at the printed camera for the
  // measure and restored before anything paints.
  const world = desk.querySelector<HTMLElement>("[data-viewport-world]");
  const saved = world ? { transform: world.style.transform, zoom: world.style.getPropertyValue("--plan-zoom") } : null;
  if (world) {
    world.style.transform = "none";
    world.style.setProperty("--plan-zoom", "1");
  }
  try {
    readUnderlayInk(grid, frame, viewportEl.getBoundingClientRect(), sheet.viewport.underlay ?? null);
    desk.querySelectorAll(selectors).forEach((node) => {
      const box = node.getBoundingClientRect();
      if (box.width > 0 || box.height > 0) markBusy(grid, toPaper(box, frame));
    });
  } finally {
    if (world && saved) {
      world.style.transform = saved.transform;
      world.style.setProperty("--plan-zoom", saved.zoom);
    }
  }
  return true;
}

/**
 * The clear spot for a new added view on the Sheet on the desk (2026-10-04):
 * the frame's top left in paper inches, or `undefined` when the desk is not
 * showing the Sheet (the model then picks, view-spot.ts). Reads the plan's own
 * ink, so a view lands on bare paper beside the building, off the plan notes.
 */
export function findViewSpot(sheet: Sheet, devices: readonly Device[], furniture: PlotLike, size: { widthIn: number; heightIn: number }): { xIn: number; yIn: number } | undefined {
  const grid = viewGrid(sheet, devices, furniture);
  return grid ? chooseViewSpot(grid, size) : undefined;
}

/**
 * The first of `sizes` (largest first) that fits on clear paper, and its spot;
 * null when none does, undefined when the desk is not showing the Sheet.
 */
export function findClearViewSpot<T extends { widthIn: number; heightIn: number }>(sheet: Sheet, devices: readonly Device[], furniture: PlotLike, sizes: readonly T[]): { size: T; at: { xIn: number; yIn: number } } | null | undefined {
  const grid = viewGrid(sheet, devices, furniture);
  if (!grid) return undefined;
  for (const size of sizes) {
    const at = clearViewSpot(grid, size);
    if (at) return { size, at };
  }
  return null;
}

function viewGrid(sheet: Sheet, devices: readonly Device[], furniture: PlotLike): Occupancy | undefined {
  const grid = viewSpotGrid(sheet);
  if (!measureDrawn(sheet, grid, `${DRAWN_ON_SHEET}, [data-notes-frame], [data-enlarged-plan]`)) return undefined;
  // A thin wall line inks a sliver of its cell; for a view, any cell the plan draws in is plan.
  for (let i = 0; i < grid.busy.length; i += 1) if (grid.busy[i]! >= 0.03) grid.busy[i] = 1;
  // The model's boxes too (notes, views, north arrow and key plan), all but the page it cannot see.
  for (const { box, amount, hard } of viewObstacles({ ...furniture, devices }, sheet)) if (hard) markHard(grid, box); else if (amount >= 1) markBusy(grid, box, amount);
  return grid;
}
