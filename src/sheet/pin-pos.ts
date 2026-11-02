import type { Device, DevicePin } from "../document/device.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { frameMiddle, geomBox, rotateShapeAbout, shapeBox, shapeFrame, type Shape } from "../document/shapes.ts";
import { devicePinInfo, paperToPin } from "./device-pin.ts";
import { shapePin } from "./pin-state.ts";
import { pinFrom, pinPoint, type Pin } from "./handle-kit.ts";

/**
 * Visio's Pin Pos: the Size & Position window's list of nine spots for the
 * pin, which is also how Visio puts a moved pin back ("In the box to the
 * right of Pin Pos use the dropdown arrow and select Centre-Centre",
 * https://www.stl-training.co.uk/post-10169-rotation-centre.html; Microsoft,
 * "Set the dimensions and position of a shape by using the Size & Position
 * window"). Picking one moves only the pin; the Shape stays where it is.
 * A pin dragged anywhere else reads Custom.
 */

export const PIN_POS: readonly { readonly name: string; readonly fx: number; readonly fy: number }[] = [
  { name: "Top-Left", fx: 0, fy: 0 },
  { name: "Top-Center", fx: 0.5, fy: 0 },
  { name: "Top-Right", fx: 1, fy: 0 },
  { name: "Center-Left", fx: 0, fy: 0.5 },
  { name: "Center-Center", fx: 0.5, fy: 0.5 },
  { name: "Center-Right", fx: 1, fy: 0.5 },
  { name: "Bottom-Left", fx: 0, fy: 1 },
  { name: "Bottom-Center", fx: 0.5, fy: 1 },
  { name: "Bottom-Right", fx: 1, fy: 1 },
];

export const CUSTOM = "Custom";
/** A Device whose Block sets its own pin (a camera's lens) can go back to it. */
export const BLOCK_PIN = "Block's pin";

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-4;

/** The Pin Pos name for a pin given as shares of its box. */
export function pinPosName(pin: Pin): string {
  return PIN_POS.find((pos) => near(pos.fx, pin.fx) && near(pos.fy, pin.fy))?.name ?? CUSTOM;
}

/** Shapes that turn have a pin; a Line, Wall, Dimension, Text box, Callout or Image has none. */
export function shapeTurns(shape: Shape): boolean {
  return !["line", "arrow", "wall", "divider", "matchline", "dimension", "text", "callout", "image"].includes(shape.geom.kind);
}

/**
 * A Shape's pin is kept as shares of its picked frame (shapeBox, a hair
 * outside the stroke); Pin Pos reads and writes it as shares of the Shape's
 * own outline, as Visio's Width*0 sits on the shape's edge.
 */
export function shapePinPos(shape: Shape): string {
  // A turned Shape is read standing upright in its own frame (shapeFrame), where its pin's shares live.
  const upright = uprightShape(shape);
  const frame = shapeBox(upright);
  const point = pinPoint(frame, shapePin(shape));
  const own = geomBox(upright.geom);
  return pinPosName({ fx: own.widthIn > 1e-9 ? (point.xIn - own.xIn) / own.widthIn : 0.5, fy: own.heightIn > 1e-9 ? (point.yIn - own.yIn) / own.heightIn : 0.5 });
}

/** The Shape turned back upright about its frame's middle, so its own box is its turned frame's box. */
function uprightShape(shape: Shape): Shape {
  const frame = shapeFrame(shape);
  return frame.deg ? rotateShapeAbout(shape, -frame.deg, frameMiddle(frame)) : shape;
}

function shapePinAt(shape: Shape, pos: { fx: number; fy: number }): Pin {
  const upright = uprightShape(shape);
  const own = geomBox(upright.geom);
  return pinFrom(shapeBox(upright), { xIn: own.xIn + own.widthIn * pos.fx, yIn: own.yIn + own.heightIn * pos.fy });
}

/** A Device's pin as shares of its box (its saved pin is kept in the symbol's square). */
function deviceBoxPin(document: PlotDocument, device: Device): { box: Pin; home: Pin; homeIsSpot: boolean } | null {
  const info = devicePinInfo(document, device);
  if (!info) return null;
  const { frame } = info;
  const toBox = (pin: DevicePin): Pin => ({ fx: 0.5 + ((pin.fx - 0.5) * frame.size) / frame.widthIn, fy: 0.5 + ((pin.fy - 0.5) * frame.size) / frame.heightIn });
  const home = toBox(info.home);
  return { box: toBox(info.pin), home, homeIsSpot: pinPosName(home) !== CUSTOM };
}

export function devicePinPos(document: PlotDocument, device: Device): { value: string; options: readonly string[] } | null {
  const pins = deviceBoxPin(document, device);
  if (!pins) return null;
  const options = [...(pins.homeIsSpot ? [] : [BLOCK_PIN]), ...PIN_POS.map((pos) => pos.name), CUSTOM];
  const onHome = !device.pin && !pins.homeIsSpot;
  return { value: onHome ? BLOCK_PIN : pinPosName(pins.box), options };
}

/** The pin a Pin Pos pick writes on a Device: null puts it back on its Block's own. */
export function devicePinFor(document: PlotDocument, device: Device, name: string): DevicePin | null | undefined {
  const info = devicePinInfo(document, device);
  if (!info) return undefined;
  if (name === BLOCK_PIN) return null;
  const pos = PIN_POS.find((item) => item.name === name);
  if (!pos) return undefined;
  const { frame } = info;
  // The spot on the Device's box, turned with it, back into the symbol's square.
  const a = (frame.turnDeg * Math.PI) / 180;
  const dx = (pos.fx - 0.5) * frame.widthIn;
  const dy = (pos.fy - 0.5) * frame.heightIn;
  const point = { xIn: frame.cx + dx * Math.cos(a) - dy * Math.sin(a), yIn: frame.cy + dx * Math.sin(a) + dy * Math.cos(a) };
  const pin = paperToPin(frame, point);
  return near(pin.fx, info.home.fx) && near(pin.fy, info.home.fy) ? null : pin;
}

/** Fired when a Shape's pin moves from the panel, so the desk paints it in its new spot. */
export const PIN_MOVED_EVENT = "plot:pin-moved";

/**
 * What a Pin Pos pick does. A Device's pin is in the job, so it is an action
 * (one undo step, as a drag of the pin is). A Shape's pin lives on the desk
 * (pin-state.ts), so it is set here and the desk repaints its handles.
 */
export function pinPosEdit(input: { document: PlotDocument; sheetId?: string | undefined; sheetShapes: readonly Shape[]; field: { value: string; deviceId?: string | undefined; shapeId?: string | undefined } }): PlotAction | null {
  const { field } = input;
  if (field.deviceId) {
    const device = input.document.devices.find((item) => item.id === field.deviceId);
    const pin = device ? devicePinFor(input.document, device, field.value) : undefined;
    return device && pin !== undefined ? { type: "setDevicePin", deviceIds: [device.id], pin } : null;
  }
  const shape = input.sheetShapes.find((item) => item.id === field.shapeId);
  const pos = PIN_POS.find((item) => item.name === field.value);
  // A lone Shape's pin is saved on it (Shape.pin), one undo step, as a Device's is.
  if (shape && pos && input.sheetId) return { type: "setShapePin", sheetId: input.sheetId, shapeId: shape.id, pin: shapePinAt(shape, pos) };
  return null;
}
