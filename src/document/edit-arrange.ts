import type { Device } from "./device.ts";
import { deviceBox, geomBox, translateShape, type Box, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { newShapeId, type EditPicks } from "./edit-shared.ts";
import { clampToViewport, copyPicks, translation, type EditResult } from "./edit-transform.ts";
import type { Stencil } from "./device.ts";
import type { HeldLinks } from "./cut-links.ts";
import { moveDevicesToSheetOn } from "./move-to-sheet.ts";
import type { Pathway } from "./pathways.ts";
import type { Point } from "./geom.ts";

/**
 * Align and Distribute (Rayon's multi-select Align row), Arrange (draw order),
 * and the clipboard: Copy keeps a snapshot, Paste drops fresh copies.
 */

export type AlignTo = "left" | "center" | "right" | "top" | "middle" | "bottom" | "spread-x" | "spread-y";

type Item = { key: string; box: Box };

function itemsOf(picks: EditPicks): Item[] {
  return [
    ...picks.shapes.map((shape) => ({ key: `s:${shape.id}`, box: geomBox(shape.geom) })),
    ...picks.devices.flatMap((device) => (device.placement.kind === "placed" ? [{ key: `d:${device.id}`, box: deviceBox(device.placement) }] : [])),
  ];
}

/** How far each picked thing moves, by key (`s:` Shape id, `d:` Device id). */
export function alignShifts(picks: EditPicks, to: AlignTo): Map<string, { dx: number; dy: number }> {
  const items = itemsOf(picks);
  const spread = to === "spread-x" || to === "spread-y";
  if (items.length < (spread ? 3 : 2)) {
    throw new Error(spread ? "Pick three or more to distribute" : "Pick two or more to align");
  }
  const x0 = Math.min(...items.map((i) => i.box.xIn));
  const y0 = Math.min(...items.map((i) => i.box.yIn));
  const x1 = Math.max(...items.map((i) => i.box.xIn + i.box.widthIn));
  const y1 = Math.max(...items.map((i) => i.box.yIn + i.box.heightIn));
  const shifts = new Map<string, { dx: number; dy: number }>();
  if (spread) {
    const alongX = to === "spread-x";
    const sorted = [...items].sort((a, b) => (alongX ? a.box.xIn - b.box.xIn : a.box.yIn - b.box.yIn));
    const size = (i: Item) => (alongX ? i.box.widthIn : i.box.heightIn);
    const gap = ((alongX ? x1 - x0 : y1 - y0) - sorted.reduce((sum, i) => sum + size(i), 0)) / (sorted.length - 1);
    let at = alongX ? x0 : y0;
    for (const item of sorted) {
      const d = at - (alongX ? item.box.xIn : item.box.yIn);
      shifts.set(item.key, alongX ? { dx: d, dy: 0 } : { dx: 0, dy: d });
      at += size(item) + gap;
    }
    return shifts;
  }
  for (const { key, box } of items) {
    const dx = to === "left" ? x0 - box.xIn : to === "right" ? x1 - (box.xIn + box.widthIn) : to === "center" ? (x0 + x1) / 2 - (box.xIn + box.widthIn / 2) : 0;
    const dy = to === "top" ? y0 - box.yIn : to === "bottom" ? y1 - (box.yIn + box.heightIn) : to === "middle" ? (y0 + y1) / 2 - (box.yIn + box.heightIn / 2) : 0;
    shifts.set(key, { dx, dy });
  }
  return shifts;
}

export function alignPicks(sheet: Sheet, devices: readonly Device[], picks: EditPicks, to: AlignTo): EditResult {
  const shifts = alignShifts(picks, to);
  const moved = (key: string) => shifts.get(key) ?? { dx: 0, dy: 0 };
  return {
    sheet: {
      ...sheet,
      shapes: sheet.shapes.map((shape) => {
        const d = shifts.get(`s:${shape.id}`);
        return d ? translateShape(shape, d.dx, d.dy) : shape;
      }),
    },
    devices: devices.map((device) => {
      const d = moved(`d:${device.id}`);
      if (!shifts.has(`d:${device.id}`) || device.placement.kind !== "placed") return device;
      return { ...device, placement: { ...device.placement, xIn: device.placement.xIn + d.dx, yIn: device.placement.yIn + d.dy } };
    }),
    picked: { shapes: picks.shapes.map((s) => s.id), devices: picks.devices.map((d) => d.id) },
  };
}

export type ArrangeTo = "front" | "forward" | "backward" | "back";

/** Draw order of Shapes. Devices always draw over Shapes, so only Shapes reorder. */
export function arrangeShapes(sheet: Sheet, shapeIds: readonly string[], to: ArrangeTo): Sheet {
  const wanted = new Set(shapeIds);
  if (wanted.size === 0) throw new Error("Arrange moves Annotations. Pick an Annotation.");
  const order = [...sheet.shapes];
  if (to === "front" || to === "back") {
    const moving = order.filter((s) => wanted.has(s.id));
    const rest = order.filter((s) => !wanted.has(s.id));
    return { ...sheet, shapes: to === "front" ? [...rest, ...moving] : [...moving, ...rest] };
  }
  const step = to === "forward" ? 1 : -1;
  const indices = order.map((s, i) => (wanted.has(s.id) ? i : -1)).filter((i) => i >= 0);
  for (const i of step > 0 ? indices.reverse() : indices) {
    const j = i + step;
    if (j < 0 || j >= order.length || wanted.has(order[j]!.id)) continue;
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return { ...sheet, shapes: order };
}

/** AutoCAD's TEXTTOFRONT and HATCHTOBACK: one kind of Annotation across the whole Page. */
export type KindOrder = "words-front" | "hatches-back";

/** Text boxes, Callouts and Dimensions: what TEXTTOFRONT lifts. */
export function isWordShape(shape: Shape): boolean {
  return shape.geom.kind === "text" || shape.geom.kind === "callout" || shape.geom.kind === "dimension";
}

/** A fill region the Hatch tool made (hatch-fill.ts). */
export function isHatchShape(shape: Shape): boolean {
  return shape.geom.kind === "polyline" && shape.geom.region === "hatch";
}

/**
 * Every word Annotation on the Page above the other Shapes, or every hatch
 * under them, each keeping its order among its own kind. Shapes on a locked
 * Layer stay where they are, as AutoCAD leaves locked ones alone.
 */
export function orderKindOn(sheet: Sheet, to: KindOrder, locked: (layerId: string) => boolean = () => false): Sheet {
  const words = to === "words-front";
  const moving = sheet.shapes.filter((shape) => (words ? isWordShape(shape) : isHatchShape(shape)) && !locked(shape.layerId));
  if (moving.length === 0) {
    throw new Error(words ? "No Text, Callouts or Dimensions to bring forward on this Page" : "No hatches to send back on this Page");
  }
  const ids = new Set(moving.map((shape) => shape.id));
  const rest = sheet.shapes.filter((shape) => !ids.has(shape.id));
  return { ...sheet, shapes: words ? [...rest, ...moving] : [...moving, ...rest] };
}

/** What Copy holds: Shapes as they were, and each Device as its Block at its spot. */
export type Clip = {
  readonly shapes: readonly Shape[];
  readonly devices: readonly Device[];
  /** Cable routes, with the Devices they serve by their original ids. */
  readonly pathways?: readonly Pathway[];
  /** AutoCAD's COPYBASE: the point Paste puts under the pointer. Absent: the middle of the clip. */
  readonly base?: Point;
  /** Cut, not copied: the first Paste puts the same Devices back, each with its id, tag, photos, cable and answers. */
  readonly cut?: true;
  /** The cut Devices' cables and own equipment, put back with them. */
  readonly held?: HeldLinks;
};

/** How far a paste moves the clip so its base point (or middle) lands on `at`. */
export function pasteShift(clip: Clip, middle: Point, at: Point): { dxIn: number; dyIn: number } {
  const from = clip.base ?? middle;
  return { dxIn: at.xIn - from.xIn, dyIn: at.yIn - from.yIn };
}

export function clipOf(picks: EditPicks): Clip {
  return {
    shapes: picks.shapes.map((shape) => structuredClone(shape)),
    devices: picks.devices.map((device) => structuredClone(device)),
    pathways: (picks.pathways ?? []).map((pathway) => structuredClone(pathway)),
  };
}

/** Paste: fresh copies of the clip moved by (dx, dy). Paste in place is (0, 0). */
export function pasteClip(input: { sheet: Sheet; devices: readonly Device[]; stencil: Stencil; clip: Clip; dxIn: number; dyIn: number }): EditResult {
  if (input.clip.shapes.length === 0 && input.clip.devices.length === 0 && (input.clip.pathways?.length ?? 0) === 0) {
    throw new Error("Nothing to paste. Copy something first.");
  }
  const known = input.clip.devices.filter((device) => input.stencil.blocks.some((block) => block.id === device.blockId));
  // A cut Device is the same real one on its new spot, so Walkthru and Survey go on knowing it. Once it is on a Page
  // again (a second Paste, or Undo first), or its tag is taken, Paste makes a new Device, as after Copy.
  const back = devicesPutBack(input.clip, input.devices).filter((device) => known.includes(device));
  const same = new Set(back.map((device) => device.id));
  const devices = [...input.devices, ...back.map((device) => putBack(device, input))];
  const picks: EditPicks = {
    shapes: input.clip.shapes.map((shape) => ({ ...shape, id: newShapeId() })),
    devices: known.filter((device) => !same.has(device.id)),
    pathways: [...(input.clip.pathways ?? [])],
  };
  const done = copyPicks({ sheet: input.sheet, devices, stencil: input.stencil, picks, same, placements: [translation(input.dxIn, input.dyIn)] });
  return { ...done, picked: { ...done.picked, devices: [...same, ...done.picked.devices] } };
}

/** The cut Devices a Paste puts back as themselves: those not on a Page again, whose tag is still free. */
export function devicesPutBack(clip: Clip, devices: readonly Device[]): readonly Device[] {
  if (!clip.cut) return [];
  const taken = new Set(devices.flatMap((device) => [device.id, device.name]));
  return clip.devices.filter((device) => device.placement.kind === "placed" && !taken.has(device.id) && !taken.has(device.name));
}

/** The Device that was cut, moved by the paste's step and on the Sheet pasted on. */
function putBack(device: Device, { sheet, stencil, dxIn, dyIn }: { sheet: Sheet; stencil: Stencil; dxIn: number; dyIn: number }): Device {
  if (device.placement.kind !== "placed") return device;
  const at = clampToViewport(sheet, { xIn: device.placement.xIn + dxIn, yIn: device.placement.yIn + dyIn });
  if (device.placement.sheetId === sheet.id) return { ...device, placement: { ...device.placement, ...at } };
  return moveDevicesToSheetOn({ stencil, devices: [device], sheet, deviceIds: [device.id], at })[0]!;
}
