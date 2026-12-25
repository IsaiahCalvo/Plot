import type { DevicePin } from "../document/device.ts";
import type { Point } from "../document/geom.ts";
import type { PickItem, PlotDocument, Sheet } from "../document/model.ts";
import { boxStops, nearestStop, shapeStops, type PinStop } from "../document/pin-snap.ts";
import type { SnapKind } from "../document/snap.ts";
import { frameToPaper, type Box, type ShapeFrame } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";
import { pillSvg, snapGlyphSvg } from "./canvas-feedback.ts";
import { deviceStops, devicePinInfo, paperToPin, type PinFrame } from "./device-pin.ts";
import { KIT, pinPoint, pxToIn } from "./handle-kit.ts";
import { pinFor, pinKey, shapePin } from "./pin-state.ts";

/**
 * What a pin drag works on: the spot it starts from, every point it can snap
 * to, and, for one Device, the frame its saved pin is written in.
 */
export type PinTarget = {
  readonly key: string;
  readonly center: Point;
  readonly stops: readonly PinStop[];
  readonly device?: { readonly id: string; readonly frame: PinFrame; readonly home: DevicePin };
};

/** One lone placed Device in the pick, or null. */
function loneDevice(items: readonly PickItem[]): string | null {
  return items.length === 1 && items[0]!.kind === "device" ? items[0]!.id : null;
}

export function pinTargetFor(input: { items: readonly PickItem[]; sheet: Sheet; document?: PlotDocument | undefined; box: Box; frame?: ShapeFrame | undefined }): PinTarget {
  const key = pinKey(input.items);
  const lone = loneDevice(input.items);
  const doc = input.document;
  const device = lone && doc ? doc.devices.find((item) => item.id === lone) : undefined;
  const info = device && doc ? devicePinInfo(doc, device) : null;
  if (device && info) {
    return { key, center: info.point, stops: deviceStops(info), device: { id: device.id, frame: info.frame, home: info.home } };
  }
  const stops: PinStop[] = [];
  for (const item of input.items) {
    if (item.kind === "shape") {
      const shape = input.sheet.shapes.find((entry) => entry.id === item.id);
      if (shape) stops.push(...shapeStops(shape));
    } else if (item.kind === "device" && doc) {
      const one = doc.devices.find((entry) => entry.id === item.id);
      const each = one ? devicePinInfo(doc, one) : null;
      if (each) stops.push(...deviceStops(each).filter((stop) => !stop.label.endsWith("group") && !stop.label.endsWith("group side")));
    }
  }
  const lonely = input.items.length === 1 && input.items[0]!.kind === "shape";
  // A turned Shape's box stops are its own turned corners and side middles (Survey's turned frame).
  const frame = input.frame;
  const lay = (point: Point): Point => (frame ? frameToPaper(frame, point) : point);
  stops.push(...boxStops(input.box, lonely ? "shape" : "group", lonely ? 3 : 2).map((stop) => ({ ...stop, point: lay(stop.point) })));
  const loneShape = lonely ? input.sheet.shapes.find((entry) => entry.id === input.items[0]!.id) : undefined;
  return { key, center: lay(pinPoint(input.box, loneShape ? shapePin(loneShape) : pinFor(key, input.box))), stops };
}

/**
 * Where the pin lands: the nearest snap point within 10 px (Visio's snap
 * strength), else where the pointer is. Alt (`free`) never snaps.
 */
export function snapPinTo(target: PinTarget, raw: Point, zoom: number, free: boolean): { point: Point; hit: PinStop | null } {
  if (free) return { point: raw, hit: null };
  const hit = nearestStop(target.stops, raw, pxToIn(KIT.pinSnap, zoom));
  return hit ? { point: hit.point, hit } : { point: raw, hit: null };
}

/** The Device pin a release writes: null when it is back on the Block's own pin. */
export function devicePinAt(target: PinTarget, point: Point): DevicePin | null {
  if (!target.device) return null;
  const pin = paperToPin(target.device.frame, point);
  const home = target.device.home;
  return Math.abs(pin.fx - home.fx) < 1e-4 && Math.abs(pin.fy - home.fy) < 1e-4 ? null : pin;
}

const GLYPH: Readonly<Record<PinStop["kind"], SnapKind>> = { center: "center", corner: "endpoint", middle: "midpoint" };

/** Visio's snap feedback: the snap mark on the point and its name in a pill beside it. */
export function pinSnapSvg(hit: PinStop | null, zoom: number): string {
  if (!hit) return "";
  const glyph = snapGlyphSvg({ kind: GLYPH[hit.kind], point: hit.point, distance: 0 }, zoom);
  const z = Math.max(zoom, 0.02);
  const width = Math.max(28, hit.label.length * 6.2 + 14);
  const at = { x: hit.point.xIn * PX_PER_IN + (14 + width / 2) / z, y: hit.point.yIn * PX_PER_IN - 18 / z };
  return `<g class="pin-snap" data-pin-snap="${hit.label}">${glyph}${pillSvg(at, hit.label, 0, zoom)}</g>`;
}
