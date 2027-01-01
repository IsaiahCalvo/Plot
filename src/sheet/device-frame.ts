import { drawnAt, fanShifts } from "../document/device-fan.ts";
import type { Device, PlotDocument, Sheet } from "../document/model.ts";
import { deviceBox, turnPoint, type Box, type Point } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";
import { devicePinInfo } from "./device-pin.ts";
import { KIT, kitFactor, pinFrom } from "./handle-kit.ts";
import { boxHandles, CORNER_IDS, HANDLE_PX, type Handle } from "./handles.ts";

/** One picked Device's frame on the paper: where its handles stand, for the kit (select-ui.ts) and what must keep off it. */

/** A glyph under this many screen px gets corner ticks, not resize squares. */
export const SMALL_DEVICE_PX = 20;
export const SMALL_DEVICE_TOUCH_PX = 24;

function isCoarsePointer(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

/**
 * A Device's selection frame: its painted glyph grown so a corner handle (or
 * tick) sits wholly outside the symbol, and at least 20 px (24 on touch) across.
 */
export function deviceFrameBox(glyph: Box, zoom: number, touch = false): Box {
  const perPx = 1 / (PX_PER_IN * Math.max(zoom, 0.01));
  // The dot grows with the zoom as Survey's does (handle-kit.ts), so the frame stands off by its radius.
  const pad = (Math.max(HANDLE_PX / 2, KIT.cornerR * kitFactor(zoom)) + 3) * perPx;
  const min = (touch ? SMALL_DEVICE_TOUCH_PX : SMALL_DEVICE_PX) * perPx;
  const w = Math.max(glyph.widthIn + pad * 2, min);
  const h = Math.max(glyph.heightIn + pad * 2, min);
  const cx = glyph.xIn + glyph.widthIn / 2;
  const cy = glyph.yIn + glyph.heightIn / 2;
  return { xIn: cx - w / 2, yIn: cy - h / 2, widthIn: w, heightIn: h };
}

/**
 * The box a Device paints, in inches: its paper size at every zoom. A symbol
 * zooms with the paper like a printed drawing, so the frame hugs its true size.
 * `zoom` is kept for callers; it no longer changes the box.
 */
export function paintedDeviceBox(placement: { xIn: number; yIn: number; widthIn: number; heightIn: number }, _zoom?: number): Box {
  return deviceBox({ xIn: placement.xIn, yIn: placement.yIn, widthIn: placement.widthIn, heightIn: placement.heightIn });
}

/** A lone Device's frame, handles and turn, in inches on the plan. */
export function deviceKit(document: PlotDocument, sheet: Sheet, device: Device, zoom: number): { handles: Handle[]; box: Box; turn: ({ deg: number } & Point) | null } {
  // A Device in a stack is framed where its glyph is drawn (device-fan.ts).
  const shown = drawnAt(device, fanShifts(document.devices, sheet.id));
  const glyph = paintedDeviceBox(shown.placement as Extract<Device["placement"], { kind: "placed" }>, zoom);
  // The frame stands clear of the glyph (critique 3, finding 3): handles sit
  // outside the symbol, never on it, so a small Device stays in sight.
  const box = deviceFrameBox(glyph, zoom, isCoarsePointer());
  // Visio's pin, saved on the Device or its Block (device-pin.ts), placed on this frame.
  const pinInfo = devicePinInfo(document, shown);
  // Survey: the frame turns with the symbol, about the Device's middle, and the
  // handles ride on it. The pin is read in that upright frame.
  const middle = { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 };
  const deg = pinInfo?.frame.turnDeg ?? 0;
  const turn = deg ? { deg, ...middle } : null;
  const pin = pinInfo ? pinFrom(box, turnPoint(pinInfo.point, -deg, middle)) : null;
  // The shared kit (handle-kit.ts): Survey's round corners resize the glyph
  // (device-drag.ts owns that), and the rotate handle and the pin turn the
  // Device about the pin through the pick's own turn (desk-tools.ts). Survey's tiers
  // (handles.ts) cull the corners on a small frame, down to the bottom right one.
  const handles = boxHandles({ box, zoom, pin }).filter(
    (handle) => (CORNER_IDS as readonly string[]).includes(handle.id) || handle.shape === "rotate" || handle.shape === "pin",
  );
  return { handles, box, turn };
}

/** Where a lone Device's rotate handle stands on the plan, in inches. */
export function deviceRotateAt(document: PlotDocument, sheet: Sheet, device: Device, zoom: number): Point | null {
  const { handles, turn } = deviceKit(document, sheet, device, zoom);
  const rotate = handles.find((handle) => handle.shape === "rotate");
  return rotate ? turnPoint({ xIn: rotate.xIn, yIn: rotate.yIn }, turn?.deg ?? 0, turn ?? rotate) : null;
}
