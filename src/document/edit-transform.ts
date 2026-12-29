import { dropDeviceOn, normalRotation, type Device, type Stencil } from "./device.ts";
import type { Point } from "./geom.ts";
import { geomBox, mirrorShapeAbout, rotateShapeAbout, scaleShapeAbout, stretchShapeAbout, translateShape, type Shape } from "./shapes.ts";
import { viewportBoxInches, type Sheet, CANVAS_REACH_IN } from "./sheet.ts";
import { newShapeId, type EditPicks } from "./edit-shared.ts";
import { carryPathwaysOn, copyPathwaysOn } from "./pathway-actions.ts";
import { normalizeHeading } from "./view-cone.ts";

/**
 * Move, Copy, Rotate, Scale, Mirror, Array and Polar array on a whole pick:
 * Shapes and Devices together, the way Rayon runs them on a selection. A
 * Device is a symbol with a drop point, so it travels with the pick but keeps
 * its own size and stays upright. A copied Device is a new Device with the
 * next tag in its Series, as a drop from the Stencil would be.
 */

export type Placement = {
  readonly shape: (shape: Shape) => Shape;
  readonly point: (point: Point) => Point;
  /** Degrees each placed Device's symbol turns as well (the rotate handle). */
  readonly turn?: number;
  /** Degrees the plan itself turns (Rotate): where a camera or a beam looks turns with it. */
  readonly aim?: number;
};

export type EditResult = { readonly sheet: Sheet; readonly devices: readonly Device[]; readonly picked: { shapes: string[]; devices: string[]; pathways?: string[]; markers?: string[] } };

export function translation(dxIn: number, dyIn: number): Placement {
  return { shape: (shape) => translateShape(shape, dxIn, dyIn), point: (p) => ({ xIn: p.xIn + dxIn, yIn: p.yIn + dyIn }) };
}

/** Model degrees: positive turns clockwise on the page, as `rotateShapeAbout` does. */
export function rotation(deg: number, center: Point, turnDevices = false): Placement {
  const rad = (deg * Math.PI) / 180;
  const turn = (p: Point): Point => ({
    xIn: center.xIn + (p.xIn - center.xIn) * Math.cos(rad) - (p.yIn - center.yIn) * Math.sin(rad),
    yIn: center.yIn + (p.xIn - center.xIn) * Math.sin(rad) + (p.yIn - center.yIn) * Math.cos(rad),
  });
  return { shape: (shape) => rotateShapeAbout(shape, deg, center), point: turn, aim: deg, ...(turnDevices ? { turn: deg } : {}) };
}

/** `ratioY`: a different factor down the page, a free stretch (the pick box's side grips, or a corner without Shift). */
export function scaling(ratio: number, origin: Point, ratioY?: number): Placement {
  if (!(ratio > 0) || !Number.isFinite(ratio)) {
    throw new Error("Type a scale factor above 0");
  }
  if (ratioY !== undefined && Math.abs(ratioY - ratio) > 1e-9) {
    if (!(ratioY > 0) || !Number.isFinite(ratioY)) throw new Error("Type a scale factor above 0");
    return {
      shape: (shape) => stretchShapeAbout(shape, ratio, ratioY, origin),
      point: (p) => ({ xIn: origin.xIn + (p.xIn - origin.xIn) * ratio, yIn: origin.yIn + (p.yIn - origin.yIn) * ratioY }),
    };
  }
  return {
    shape: (shape) => scaleShapeAbout(shape, ratio, origin),
    point: (p) => ({ xIn: origin.xIn + (p.xIn - origin.xIn) * ratio, yIn: origin.yIn + (p.yIn - origin.yIn) * ratio }),
  };
}

/** A scale that may also mirror through its origin: a pick box grip dragged through the held side. */
export function flippedScaling(edit: { ratio: number; origin: Point; ratioY?: number; flipX?: boolean; flipY?: boolean }): Placement {
  const o = edit.origin;
  const steps = [
    scaling(edit.ratio, o, edit.ratioY),
    ...(edit.flipX ? [reflection(o, { xIn: o.xIn, yIn: o.yIn + 1 })] : []),
    ...(edit.flipY ? [reflection(o, { xIn: o.xIn + 1, yIn: o.yIn })] : []),
  ];
  if (steps.length === 1) return steps[0]!;
  return {
    shape: (shape) => steps.reduce((s, step) => step.shape(s), shape),
    point: (p) => steps.reduce((q, step) => step.point(q), p),
  };
}

/**
 * Line up by two points, AutoCAD's ALIGN with scale: `from[0]` lands on
 * `to[0]` and `from[1]` on `to[1]`, so the pick moves, turns and grows as one.
 * It lines a starter outline up with the photo under it.
 */
export function twoPointMatch(from: readonly [Point, Point], to: readonly [Point, Point], scale = true): Placement {
  const [a, b] = from;
  const [c, d] = to;
  const was = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
  const now = Math.hypot(d.xIn - c.xIn, d.yIn - c.yIn);
  if (!(was >= 0.01) || !(now >= 0.01)) {
    throw new Error("Pick two points farther apart");
  }
  const deg = ((Math.atan2(d.yIn - c.yIn, d.xIn - c.xIn) - Math.atan2(b.yIn - a.yIn, b.xIn - a.xIn)) * 180) / Math.PI;
  // AutoCAD's ALIGN asks "Scale objects based on alignment points?"; No only moves and turns.
  const steps = [...(scale ? [scaling(now / was, a)] : []), rotation(deg, a), translation(c.xIn - a.xIn, c.yIn - a.yIn)];
  return {
    shape: (shape) => steps.reduce((s, step) => step.shape(s), shape),
    point: (p) => steps.reduce((q, step) => step.point(q), p),
  };
}

export function reflection(a: Point, b: Point): Placement {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) {
    throw new Error("That mirror line is too short");
  }
  const flip = (p: Point): Point => {
    const t = ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / len2;
    return { xIn: 2 * (a.xIn + t * dx) - p.xIn, yIn: 2 * (a.yIn + t * dy) - p.yIn };
  };
  return { shape: (shape) => mirrorShapeAbout(shape, a, b), point: flip };
}

export function clampToViewport(sheet: Sheet, point: Point): Point {
  // The canvas is endless (sheet.ts CANVAS_REACH_IN): only a point past its reach is pulled back.
  const box = viewportBoxInches(sheet);
  const far = CANVAS_REACH_IN;
  return { xIn: Math.min(box.w + far, Math.max(-far, point.xIn)), yIn: Math.min(box.h + far, Math.max(-far, point.yIn)) };
}

/**
 * A camera's Heading and a beam's heading are directions on the building, so they turn with it. Rotate moved
 * the camera round the center and left its cone pointing where it had: a plan turned 10 degrees left every
 * cone 10 degrees off its wall (Calvary Old Bridge B02, 2026-11-10).
 */
function aimed(device: Device, aim: number, camera: boolean): Device {
  let out = device;
  if (device.view?.headingDeg !== undefined || camera) out = { ...out, view: { ...out.view, headingDeg: normalizeHeading((device.view?.headingDeg ?? 0) + aim) } };
  if (device.range?.headingDeg !== undefined) out = { ...out, range: { ...device.range, headingDeg: normalizeHeading(device.range.headingDeg + aim) } };
  return out;
}

function placeDevice(sheet: Sheet, device: Device, point: (p: Point) => Point, turn = 0, aim = 0, camera = false): Device {
  if (device.placement.kind !== "placed") return device;
  const next = clampToViewport(sheet, point({ xIn: device.placement.xIn, yIn: device.placement.yIn }));
  const moved = { ...device, placement: { ...device.placement, ...next } };
  const placed = aim ? aimed(moved, aim, camera) : moved;
  if (!turn) return placed;
  // A camera with no Rotation is drawn at its heading (plan-symbols.ts symbolTurnDeg), so it turns from there.
  const from = device.rotationDeg ?? (device.view?.headingDeg !== undefined ? Math.round(device.view.headingDeg) : 0);
  const deg = normalRotation(from + turn) ?? 0;
  const { rotationDeg: _old, ...rest } = placed;
  return deg ? { ...rest, rotationDeg: deg } : rest;
}

/** Changes the picked things in place. */
export function transformPicks(input: { sheet: Sheet; devices: readonly Device[]; picks: EditPicks; placement: Placement; stencil?: Stencil }): EditResult {
  const cameras = new Set((input.stencil?.blocks ?? []).filter((block) => block.figure === "camera").map((block) => block.id));
  const shapeIds = new Set(input.picks.shapes.map((shape) => shape.id));
  const deviceIds = new Set(input.picks.devices.map((device) => device.id));
  const pathwayIds = (input.picks.pathways ?? []).map((pathway) => pathway.id);
  // Note markers ride the same move. A window pick counted them, then Rotate left them where they
  // were while everything they pointed at turned (Calvary B02, 2026-11-10).
  const markerIds = new Set((input.picks.markers ?? []).map((marker) => marker.id));
  const marked = markerIds.size === 0 ? input.sheet : { ...input.sheet, markers: input.sheet.markers.map((marker) => (markerIds.has(marker.id) ? { ...marker, ...clampToViewport(input.sheet, input.placement.point({ xIn: marker.xIn, yIn: marker.yIn })) } : marker)) };
  const shaped = { ...marked, shapes: marked.shapes.map((shape) => (shapeIds.has(shape.id) ? input.placement.shape(shape) : shape)) };
  return {
    sheet: carryPathwaysOn(shaped, pathwayIds, input.placement.point),
    // The same list when no Device moves, so the set's schedules are not laid out again.
    devices: deviceIds.size === 0 ? input.devices : input.devices.map((device) => (deviceIds.has(device.id) ? placeDevice(input.sheet, device, input.placement.point, input.placement.turn, input.placement.aim, cameras.has(device.blockId)) : device)),
    picked: { shapes: [...shapeIds], devices: [...deviceIds], pathways: pathwayIds, markers: [...markerIds] },
  };
}

/**
 * What a copy keeps from its original, as Rayon's copy keeps every property:
 * the Typical, the cable, the Schedule facts, the camera view, the closet and
 * the network settings. The switch, port, address and MAC are one Device's own, so
 * the copy starts with them blank.
 */
function withoutDoor(fields: NonNullable<Device["fields"]>): Partial<Device> {
  const { door: _door, ...rest } = structuredClone(fields) as Record<string, string>;
  return Object.keys(rest).length > 0 ? { fields: rest as Device["fields"] } : {};
}

function withoutLocation(fields: NonNullable<Device["fields"]>): Device["fields"] {
  const { location: _location, ...rest } = fields as Record<string, string>;
  return rest as Device["fields"];
}

function carriedFields(device: Device): Partial<Device> {
  return {
    typical: device.typical,
    cable: device.cable,
    // The copy lands like a new drop, on its own closet's switch at the next free port (land-all.ts):
    // keeping the switch name with no port left it on the first copy's switch with a blank port (bughunt 8).
    patch: { ...device.patch, switch: "", switchPort: "", patchPanelPort: "", ip: "", mac: "" },
    ...(device.sizeOverride ? { sizeOverride: true as const } : {}),
    // The door number is one door's own, as the IP is: a copied reader kept "101" and joined door 101 as
    // a second reader, so it never got a door port or a Door Schedule row (bughunt 8). The copy's door
    // parts still group by where they sit.
    ...(device.fields ? withoutDoor(device.fields) : {}),
    ...(device.view ? { view: structuredClone(device.view) } : {}),
    ...(device.homeClosetId ? { homeClosetId: device.homeClosetId } : {}),
    ...(device.rotationDeg ? { rotationDeg: device.rotationDeg } : {}),
    // The pin he moved rides with the copy, as Visio copies a shape's PinX and PinY.
    ...(device.pin ? { pin: { ...device.pin } } : {}),
    // An existing or demolished Device copies as one; a relocated one's old spot is its own, so its copy is New.
    ...(device.status && device.status !== "relocate" ? { status: device.status } : {}),
    // Suite rule (docs/suite/SUITE-RULES.md, "One device, one shared id"): every copy keeps its shared id, as Duplicate Page does.
    ...(device.suiteId ? { suiteId: device.suiteId } : {}),
    ...(device.walkCategory ? { walkCategory: device.walkCategory } : {}),
  };
}

/** Adds one placed copy of each picked thing. Copied Devices take fresh tags. */
export function copyPicks(input: {
  sheet: Sheet;
  devices: readonly Device[];
  stencil: Stencil;
  picks: EditPicks;
  placements: readonly Placement[];
  /** Devices that are themselves on the Sheet already (a cut put back), for the routes that serve them. */
  same?: ReadonlySet<string>;
}): EditResult {
  const made: Shape[] = [];
  let devices = [...input.devices];
  const madeDevices: string[] = [];
  let sheet = input.sheet;
  const madePathways: string[] = [];
  for (const placement of input.placements) {
    const copyOf = new Map<string, string>([...(input.same ?? [])].map((id) => [id, id]));
    for (const shape of input.picks.shapes) {
      made.push(placement.shape({ ...shape, id: newShapeId() }));
    }
    for (const device of input.picks.devices) {
      if (device.placement.kind !== "placed") continue;
      const at = clampToViewport(input.sheet, placement.point({ xIn: device.placement.xIn, yIn: device.placement.yIn }));
      const before = devices.length;
      devices = dropDeviceOn({ stencil: input.stencil, devices, sheet: input.sheet, blockId: device.blockId, xIn: at.xIn, yIn: at.yIn });
      const added = devices[before];
      if (added && added.placement.kind === "placed") {
        // A closet set by hand stays with a copy on its own floor; on another floor the copy homes by that floor's rule.
        const { homeClosetId, ...rest } = carriedFields(device);
        const onFloor = added.buildingFloor === device.buildingFloor && homeClosetId ? { ...rest, homeClosetId } : rest;
        // A typed Location is a room on the Sheet it was copied from: pasted on another Sheet, the copy takes its
        // room from that plan instead, as a duplicated Sheet's Devices do (third-path walk, 2026-11-10: a reader
        // copied from the second floor printed "Classroom 202" on the first floor's schedules).
        const carried = device.placement.sheetId !== input.sheet.id && onFloor.fields?.location ? { ...onFloor, fields: withoutLocation(onFloor.fields) } : onFloor;
        devices[before] = { ...added, ...carried, layerId: device.layerId, description: device.description, placement: { ...added.placement, widthIn: device.placement.widthIn, heightIn: device.placement.heightIn } };
        madeDevices.push(added.id);
        copyOf.set(device.id, added.id);
      }
    }
    // A route copies with the pick and serves the copies of its Devices.
    const routes = copyPathwaysOn(sheet, input.picks.pathways ?? [], placement.point, copyOf);
    sheet = routes.sheet;
    madePathways.push(...routes.made);
  }
  return {
    sheet: { ...sheet, shapes: [...input.sheet.shapes, ...made] },
    devices,
    picked: { shapes: made.map((shape) => shape.id), devices: madeDevices, pathways: madePathways },
  };
}

/** The placements for a straight Array: `count` includes the original. */
export function arrayPlacements(dxIn: number, dyIn: number, count: number): Placement[] {
  const total = Math.round(count);
  if (!(total >= 2) || total > 100) throw new Error("Array makes 2 to 100 in a row");
  return Array.from({ length: total - 1 }, (_, i) => translation(dxIn * (i + 1), dyIn * (i + 1)));
}

/**
 * The placements for a Polar array about `center`. A full circle spaces
 * `count` evenly; a part circle puts the first and last at its two ends.
 * `turnItems` false keeps each copy upright and only moves it round.
 */
export function polarPlacements(center: Point, count: number, fillDeg: number, turnItems: boolean): Placement[] {
  const total = Math.round(count);
  if (!(total >= 2) || total > 100) throw new Error("Polar array makes 2 to 100 round the center");
  if (!Number.isFinite(fillDeg) || fillDeg === 0 || Math.abs(fillDeg) > 360) throw new Error("Type a fill angle from 1° to 360°");
  const step = Math.abs(Math.abs(fillDeg) - 360) < 1e-9 ? fillDeg / total : fillDeg / (total - 1);
  return Array.from({ length: total - 1 }, (_, i) => {
    const turn = rotation(step * (i + 1), center);
    if (turnItems) return turn;
    return {
      shape: (shape: Shape) => {
        const c = shapeMiddle(shape);
        const to = turn.point(c);
        return translateShape(shape, to.xIn - c.xIn, to.yIn - c.yIn);
      },
      point: turn.point,
    };
  });
}

function shapeMiddle(shape: Shape): Point {
  const g = shape.geom;
  if (g.kind === "circle" || g.kind === "arc") return { xIn: g.cx, yIn: g.cy };
  const box = geomBox(g);
  return { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 };
}
