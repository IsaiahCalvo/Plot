import type { Device } from "./device.ts";
import { boxInside, boxOutside, frameOf, holdDelta, holdShift, markerBox, placedDeviceBox, reachOf, shapePaintBox, shiftDevice, shiftMarker, shiftShape, type Frame } from "./frame-hold.ts";
import { isLayerLocked } from "./layers.ts";
import type { PlotDocument } from "./model.ts";
import type { Marker } from "./notes.ts";
import type { Box, Shape } from "./shapes.ts";
import { findSheet, type Sheet } from "./sheet.ts";

/**
 * The document side of frame-hold.ts: after an edit that moved, placed or
 * copied things on one Sheet, whatever it touched is held inside the canvas's reach (frame-hold.ts reachOf; the frame itself is only a crop since Nov 10 2026).
 * "together" holds the touched set as one, so a dragged pick or an array stops
 * at the edge with its layout intact; "each" holds every piece on its own
 * (a drop, a resize). Untouched things are left where they are: an old file's
 * strays are for the Markups list to show and `pullInsideFrame` to fix.
 */

export type HoldMode = "together" | "each";

type Touched = { devices: Set<string>; shapes: Set<string>; markers: Set<string> };

let lastHeld = 0;
let dragHeld = false;

/** How many things the last edit held at the frame's edge, then forget it. */
export function takeFrameHold(): number {
  const held = lastHeld;
  lastHeld = 0;
  return held;
}

/**
 * A drag that held its own preview at the edge (the marks stopped there under
 * the cursor) says so here just before it writes, so the write can tell him.
 */
export function noteDragHeld(): void {
  dragHeld = true;
}

export function takeDragHeld(): boolean {
  const held = dragHeld;
  dragHeld = false;
  return held;
}

function samePlace(a: Device["placement"], b: Device["placement"]): boolean {
  if (a === b) return true;
  if (a.kind !== "placed" || b.kind !== "placed") return a.kind === b.kind;
  return a.sheetId === b.sheetId && a.xIn === b.xIn && a.yIn === b.yIn && a.widthIn === b.widthIn && a.heightIn === b.heightIn;
}

function touchedOn(before: PlotDocument, after: PlotDocument, sheet: Sheet): Touched {
  const was = findSheet(before, sheet.id);
  const oldDevices = new Map(before.devices.map((device) => [device.id, device]));
  const oldShapes = new Map((was?.shapes ?? []).map((shape) => [shape.id, shape]));
  const oldMarkers = new Map((was?.markers ?? []).map((marker) => [marker.id, marker]));
  const devices = new Set(
    after.devices
      .filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id)
      .filter((device) => {
        const old = oldDevices.get(device.id);
        return !old || !samePlace(old.placement, device.placement);
      })
      .map((device) => device.id),
  );
  const shapes = new Set(sheet.shapes.filter((shape) => oldShapes.get(shape.id)?.geom !== shape.geom).map((shape) => shape.id));
  const markers = new Set(
    sheet.markers
      .filter((marker) => {
        const old = oldMarkers.get(marker.id);
        return !old || old.xIn !== marker.xIn || old.yIn !== marker.yIn;
      })
      .map((marker) => marker.id),
  );
  return { devices, shapes, markers };
}

type Piece = { kind: "device" | "shape" | "marker"; id: string; box: Box };

function piecesOf(document: PlotDocument, sheet: Sheet, only?: Touched): Piece[] {
  const pieces: Piece[] = [];
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (only && !only.devices.has(device.id)) continue;
    const box = placedDeviceBox(device);
    if (box) pieces.push({ kind: "device", id: device.id, box });
  }
  for (const shape of sheet.shapes) {
    if (only && !only.shapes.has(shape.id)) continue;
    pieces.push({ kind: "shape", id: shape.id, box: shapePaintBox(shape) });
  }
  for (const marker of sheet.markers) {
    if (only && !only.markers.has(marker.id)) continue;
    pieces.push({ kind: "marker", id: marker.id, box: markerBox(marker) });
  }
  return pieces;
}

/** Move the given pieces by their own shifts, keeping every untouched object. */
function applyShifts(document: PlotDocument, sheet: Sheet, shifts: ReadonlyMap<string, { dxIn: number; dyIn: number }>): PlotDocument {
  const key = (kind: string, id: string): string => `${kind}:${id}`;
  const devices = document.devices.map((device) => {
    const s = shifts.get(key("device", device.id));
    return s && device.placement.kind === "placed" && device.placement.sheetId === sheet.id ? shiftDevice(device, s.dxIn, s.dyIn) : device;
  });
  const shapes = sheet.shapes.map((shape: Shape) => {
    const s = shifts.get(key("shape", shape.id));
    return s ? shiftShape(shape, s.dxIn, s.dyIn) : shape;
  });
  const markers = sheet.markers.map((marker: Marker) => {
    const s = shifts.get(key("marker", marker.id));
    return s ? shiftMarker(marker, s.dxIn, s.dyIn) : marker;
  });
  const next: Sheet = { ...sheet, shapes, markers };
  return {
    ...document,
    devices,
    sections: document.sections.map((section) =>
      section.sheets.some((item) => item.id === sheet.id)
        ? { ...section, sheets: section.sheets.map((item) => (item.id === sheet.id ? next : item)) }
        : section,
    ),
  };
}

function shiftsFor(pieces: readonly Piece[], frame: Frame, mode: HoldMode): Map<string, { dxIn: number; dyIn: number }> {
  const shifts = new Map<string, { dxIn: number; dyIn: number }>();
  if (mode === "together") {
    const group = holdDelta(pieces.map((piece) => piece.box), 0, 0, frame);
    const moved = (box: Box): Box => ({ ...box, xIn: box.xIn + group.dxIn, yIn: box.yIn + group.dyIn });
    if (pieces.every((piece) => boxInside(moved(piece.box), frame))) {
      for (const piece of pieces) shifts.set(`${piece.kind}:${piece.id}`, { dxIn: group.dxIn, dyIn: group.dyIn });
      return shifts;
    }
  }
  for (const piece of pieces) {
    const s = holdShift(piece.box, frame);
    if (s.dxIn !== 0 || s.dyIn !== 0) shifts.set(`${piece.kind}:${piece.id}`, s);
  }
  return shifts;
}

/**
 * Hold what the edit touched on one Sheet inside its frame. Returns the
 * document unchanged when everything touched already sits inside.
 */
export function holdTouched(before: PlotDocument, after: PlotDocument, sheetId: string, mode: HoldMode): PlotDocument {
  const sheet = findSheet(after, sheetId);
  if (!sheet) return after;
  const touched = touchedOn(before, after, sheet);
  if (touched.devices.size + touched.shapes.size + touched.markers.size === 0) return after;
  const frame = reachOf(sheet);
  const pieces = piecesOf(after, sheet, touched);
  const outside = pieces.filter((piece) => !boxInside(piece.box, frame));
  if (outside.length === 0) return after;
  const shifts = shiftsFor(pieces, frame, mode);
  if (shifts.size === 0) return after;
  lastHeld += outside.length;
  return applyShifts(after, sheet, shifts);
}

/** How far past the clip a thing may poke before the Markups list calls it out. */
export const STRAY_TOL_IN = 0.03;

export type Stray = { readonly kind: "device" | "shape" | "marker"; readonly id: string; readonly gone: boolean };

/** Everything on a Sheet that the frame cuts, or hides entirely: an old file's strays. */
export function outsideFrame(document: PlotDocument, sheet: Sheet): Stray[] {
  const frame = frameOf(sheet);
  const loose: Frame = { x: frame.x - STRAY_TOL_IN, y: frame.y - STRAY_TOL_IN, w: frame.w + STRAY_TOL_IN * 2, h: frame.h + STRAY_TOL_IN * 2, r: frame.r + STRAY_TOL_IN };
  return piecesOf(document, sheet)
    .filter((piece) => !boxInside(piece.box, loose))
    .map((piece) => ({ kind: piece.kind, id: piece.id, gone: boxOutside(piece.box, frame) }));
}

/** Pull every stray on the Sheet back inside the frame, each on its own. Locked Layers stay put. */
export function pullInsideFrame(document: PlotDocument, sheetId: string): PlotDocument {
  const sheet = findSheet(document, sheetId);
  if (!sheet) throw new Error("That Sheet is not in this Project");
  const strays = new Set(outsideFrame(document, sheet).map((stray) => `${stray.kind}:${stray.id}`));
  if (strays.size === 0) throw new Error("Everything already sits inside the Viewport");
  const layerOf = (piece: Piece): string | undefined =>
    piece.kind === "device"
      ? document.devices.find((d) => d.id === piece.id)?.layerId
      : piece.kind === "shape"
        ? sheet.shapes.find((s) => s.id === piece.id)?.layerId
        : sheet.markers.find((m) => m.id === piece.id)?.layerId;
  const pieces = piecesOf(document, sheet).filter((piece) => strays.has(`${piece.kind}:${piece.id}`));
  const free = pieces.filter((piece) => {
    const layerId = layerOf(piece);
    return !layerId || !isLayerLocked(sheet.layerStates, layerId);
  });
  if (free.length === 0) throw new Error("What sits outside is on a locked Layer");
  return applyShifts(document, sheet, shiftsFor(free, frameOf(sheet), "each"));
}
