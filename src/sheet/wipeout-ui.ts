import { geomBox } from "../document/shapes.ts";
import { canWipeout, ringColor, WIPEOUT_PAPER } from "../document/wipeout.ts";
import type { Sheet } from "../document/sheet.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { currentItems, editDesk, say, send } from "./edit-command.ts";

/**
 * The desk's half of a Wipeout (document/wipeout.ts), AutoCAD's WIPEOUT with
 * its Polyline option: the picked Rectangles, closed Polylines and Circles
 * become Wipeouts. On a picture plan each takes the picture's own color round
 * it, read from the pixels the desk already holds; on a PDF plan, the paper.
 */

/** The plan picture's pixels, or null when there is no picture on the desk to read. */
function readPicture(): { width: number; height: number; data: Uint8ClampedArray } | null {
  const graphic = document.querySelector<HTMLImageElement | HTMLCanvasElement>("[data-underlay]");
  if (!graphic) return null;
  const width = graphic instanceof HTMLImageElement ? graphic.naturalWidth : graphic.width;
  const height = graphic instanceof HTMLImageElement ? graphic.naturalHeight : graphic.height;
  if (!width || !height || (graphic instanceof HTMLImageElement && !graphic.complete)) return null;
  // A smaller copy is plenty for a ring's median and keeps a 5000 px aerial quick.
  const k = Math.min(1, 2000 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return null;
  try {
    pen.drawImage(graphic, 0, 0, canvas.width, canvas.height);
    return { width: canvas.width, height: canvas.height, data: pen.getImageData(0, 0, canvas.width, canvas.height).data };
  } catch {
    return null;
  }
}

/** The color for a Wipeout over this box (Viewport inches) on the Sheet. */
function colorAround(sheet: Sheet, picture: ReturnType<typeof readPicture>, box: { xIn: number; yIn: number; widthIn: number; heightIn: number }): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "image" || !picture) return WIPEOUT_PAPER;
  const p = underlay.placement;
  const u = (x: number) => (x - p.xIn) / p.widthIn;
  const v = (y: number) => (y - p.yIn) / p.heightIn;
  return (
    ringColor({ u0: u(box.xIn), v0: v(box.yIn), u1: u(box.xIn + box.widthIn), v1: v(box.yIn + box.heightIn) }, (uu, vv) => {
      if (uu < 0 || vv < 0 || uu >= 1 || vv >= 1) return null;
      const i = (Math.floor(vv * picture.height) * picture.width + Math.floor(uu * picture.width)) * 4;
      // A see-through pixel shows the paper under it.
      const a = picture.data[i + 3]! / 255;
      return [0, 1, 2].map((c) => 255 - a * (255 - picture.data[i + c]!)) as [number, number, number];
    }) ?? WIPEOUT_PAPER
  );
}

/** Make the picked closed Shapes Wipeouts. */
export function wipeoutPicked(): void {
  const d = editDesk();
  if (!d) return;
  const picked = currentItems().filter((item) => item.kind === "shape").map((item) => d.sheet.shapes.find((shape) => shape.id === item.id)).filter((shape) => shape !== undefined);
  const closed = picked.filter((shape) => canWipeout(shape) && !shape.wipeout);
  if (closed.length === 0) {
    say(picked.some((shape) => shape.wipeout) ? "That is a Wipeout already" : "Draw a Rectangle or a closed Polyline round what to hide, pick it, then Wipeout");
    return;
  }
  const picture = d.sheet.viewport.underlay?.source.kind === "image" ? readPicture() : null;
  const colors: Record<string, string> = {};
  for (const shape of closed) colors[shape.id] = colorAround(d.sheet, picture, geomBox(shape.geom));
  send({ type: "makeWipeout", sheetId: d.sheet.id, shapeIds: closed.map((shape) => shape.id), colors }, closed.length === 1 ? "Wipeout" : `${closed.length} Wipeouts`, true);
}

/** True when the pick holds a closed Shape that can become a Wipeout. */
export function pickCanWipeout(): boolean {
  const d = editDesk();
  if (!d) return false;
  return currentItems().some((item) => {
    const shape = item.kind === "shape" ? d.sheet.shapes.find((s) => s.id === item.id) : undefined;
    return shape !== undefined && canWipeout(shape) && !shape.wipeout;
  });
}

let installed = false;

export function installWipeout(): void {
  if (installed) return;
  installed = true;
  registerCommand({
    id: "wipeout",
    label: "Wipeout",
    icon: "eraser",
    alias: "WIPEOUT",
    words: "wipeout mask hide cover blank out plan picture aerial old symbols marks clean",
    run: wipeoutPicked,
    enabled: () => editDesk() !== null,
  });
}
