import { chooseNotesSpot, emptyOccupancy, markBusy, type Box, type Occupancy } from "../document/notes-spot.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";

/**
 * The desk's half of placing a Notes frame (critique 6: it landed on the
 * building). What is drawn is read off the Sheet as it shows now: the
 * Underlay's own pixels (a PDF's canvas or an image), and the boxes of the
 * Devices, Shapes, Walls, Markers, text and placed tables. The pure half,
 * `document/notes-spot.ts`, picks the box.
 */

/** Everything drawn on the paper that the frame must not cover, besides the Underlay's ink. */
const DRAWN = [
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
function readUnderlayInk(grid: Occupancy, frame: Frame, viewport: DOMRect): void {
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
  pen.globalAlpha = Number.parseFloat(getComputedStyle(graphic).opacity) || 1;
  try {
    pen.drawImage(graphic, (box.left - originX) * perPx, (box.top - originY) * perPx, box.width * perPx, box.height * perPx);
  } catch {
    return;
  }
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
 * The spot for a new Notes frame on the Sheet on the desk, in paper inches, or
 * `undefined` when the desk is not showing it (the model's standard spot).
 */
export function findNotesSpot(sheet: Sheet): Box | undefined {
  if (typeof document === "undefined") return undefined;
  const desk = document.querySelector<HTMLElement>("[data-desk='sheet']");
  const paper = desk?.querySelector<HTMLElement>("[data-paper]");
  const viewportEl = desk?.querySelector<HTMLElement>("[data-viewport]");
  if (!desk || desk.dataset.sheetId !== sheet.id || !paper || !viewportEl) return undefined;
  const rect = paper.getBoundingClientRect();
  if (rect.width < 1) return undefined;
  const frame = { left: rect.left, top: rect.top, perIn: rect.width / sheet.template.paper.widthIn };
  const view = viewportBoxInches(sheet);
  // A quarter inch inside the Viewport's edge, so the frame never sits on its border.
  const inset = 0.25;
  const grid = emptyOccupancy({ xIn: view.x + inset, yIn: view.y + inset, widthIn: view.w - inset * 2, heightIn: view.h - inset * 2 });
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
    readUnderlayInk(grid, frame, viewportEl.getBoundingClientRect());
    desk.querySelectorAll(DRAWN).forEach((node) => {
      const box = node.getBoundingClientRect();
      if (box.width > 0 || box.height > 0) markBusy(grid, toPaper(box, frame));
    });
  } finally {
    if (world && saved) {
      world.style.transform = saved.transform;
      world.style.setProperty("--plan-zoom", saved.zoom);
    }
  }
  return chooseNotesSpot(grid);
}
