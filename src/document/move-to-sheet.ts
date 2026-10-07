import { dropSizeInches, requireBlock, type Device, type Stencil } from "./device.ts";
import { drawingNumber, viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * Move to Sheet (bughunt 8, left item 1). Cut and Paste to another floor made new Devices with no IP, MAC
 * or Excel history. This moves the same Devices: each keeps its id, tag, IP, MAC, cable, Typical and
 * landing, and only its Sheet (and spot) changes, in one undo step. A Device keeps its spot in the
 * Viewport, held inside the new Sheet's frame; `at` puts a single Device on a given spot instead.
 * Its size follows the new Sheet's scale unless he sized it by hand.
 */
export function moveDevicesToSheetOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  sheet: Sheet;
  deviceIds: readonly string[];
  at?: { readonly xIn: number; readonly yIn: number };
  symbolSizeIn?: number;
}): Device[] {
  const ids = new Set(input.deviceIds);
  const moving = input.devices.filter((device) => ids.has(device.id));
  if (moving.length === 0) throw new Error("Pick the Devices to move first");
  if (moving.length !== ids.size) throw new Error("A Device you picked is gone");
  if (input.at && moving.length !== 1) throw new Error("A spot is for one Device. To move several, leave the spot out.");
  const unplaced = moving.find((device) => device.placement.kind !== "placed");
  if (unplaced) throw new Error(`${unplaced.name} is not on a Sheet yet. Place it first.`);
  if (moving.every((device) => device.placement.kind === "placed" && device.placement.sheetId === input.sheet.id)) {
    throw new Error(`${moving.length === 1 ? `${moving[0]!.name} is` : "Those Devices are"} already on ${drawingNumber(input.sheet.id)}.`);
  }
  const box = viewportBoxInches(input.sheet);
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);
  return input.devices.map((device) => {
    if (!ids.has(device.id) || device.placement.kind !== "placed") return device;
    const size = device.sizeOverride
      ? { widthIn: device.placement.widthIn, heightIn: device.placement.heightIn }
      : dropSizeInches(requireBlock(input.stencil, device.blockId), input.sheet, input.symbolSizeIn);
    const spot = input.at ?? device.placement;
    // A relocated Device's old spot is on the Sheet it leaves: it does not travel.
    const { movedFrom: _from, ...kept } = device;
    return {
      ...kept,
      placement: { kind: "placed", sheetId: input.sheet.id, xIn: clamp(spot.xIn, box.w), yIn: clamp(spot.yIn, box.h), ...size },
    };
  });
}
