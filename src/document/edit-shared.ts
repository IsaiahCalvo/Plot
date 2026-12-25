import type { Device } from "./device.ts";
import { angleContains, normalizeAngle, type Point } from "./geom.ts";
import { lockLayerOf, type Layer } from "./layers.ts";
import type { Pathway } from "./pathways.ts";
import type { Marker } from "./notes.ts";
import { assertUnlocked, type PickItem } from "./select.ts";
import { geomSegments, type Shape, type ShapeGeom } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The pieces every edit verb shares: which Shapes and Devices a pick names on
 * this Sheet, the lock check, and ray and circle hits used by Extend and Break.
 * Pure; the model reducer and the preview both call these.
 */

export type EditPicks = {
  readonly shapes: Shape[];
  readonly devices: Device[];
  /** Cable routes in the pick: they move, turn and copy with it. */
  readonly pathways?: Pathway[];
  /** Note markers in the pick: they are points, so they move, turn, scale and mirror with it. */
  readonly markers?: Marker[];
};

/** The Shapes, placed Devices, Pathways and note Markers a pick names on this Sheet. Notes are not edited here. */
export function picksOn(sheet: Sheet, devices: readonly Device[], items: readonly PickItem[]): EditPicks {
  const shapeIds = new Set(items.filter((item) => item.kind === "shape").map((item) => item.id));
  const deviceIds = new Set(items.filter((item) => item.kind === "device").map((item) => item.id));
  const pathwayIds = new Set(items.filter((item) => item.kind === "pathway").map((item) => item.id));
  const markerIds = new Set(items.filter((item) => item.kind === "marker").map((item) => item.id));
  return {
    markers: (sheet.markers ?? []).filter((marker) => markerIds.has(marker.id)),
    shapes: sheet.shapes.filter((shape) => shapeIds.has(shape.id)),
    devices: devices.filter(
      (device) => deviceIds.has(device.id) && device.placement.kind === "placed" && device.placement.sheetId === sheet.id,
    ),
    pathways: (sheet.pathways ?? []).filter((pathway) => pathwayIds.has(pathway.id)),
  };
}

export function requirePicks(picks: EditPicks, verb: string): void {
  if (picks.shapes.length === 0 && picks.devices.length === 0 && (picks.pathways?.length ?? 0) === 0 && (picks.markers?.length ?? 0) === 0) {
    throw new Error(`Pick something to ${verb}`);
  }
}

/** Refuses the whole verb when any picked thing sits on a locked Layer. */
export function refuseLockedPicks(sheet: Sheet, layers: readonly Layer[], picks: EditPicks, verb: string): void {
  for (const shape of picks.shapes) {
    assertUnlocked({ sheet, layers, layerId: shape.layerId, verb });
  }
  for (const device of picks.devices) {
    assertUnlocked({ sheet, layers, layerId: lockLayerOf(sheet.layerStates, device), verb });
  }
  for (const pathway of picks.pathways ?? []) {
    assertUnlocked({ sheet, layers, layerId: pathway.layerId, verb });
  }
}

export function requireShape(sheet: Sheet, shapeId: string): Shape {
  const found = sheet.shapes.find((shape) => shape.id === shapeId);
  if (!found) {
    throw new Error("That Annotation is not on this Page");
  }
  return found;
}

export function pickItemsOf(shapes: readonly Shape[], devices: readonly Device[]): PickItem[] {
  return [
    ...shapes.map((shape) => ({ kind: "shape" as const, id: shape.id })),
    ...devices.map((device) => ({ kind: "device" as const, id: device.id })),
  ];
}

export function newShapeId(): string {
  return crypto.randomUUID();
}

/**
 * Where a ray from `from` along `dir` first meets `other`, as the distance
 * along the ray (dir is a unit vector). Hits closer than `minT` are ignored.
 */
export function rayHits(from: Point, dir: { x: number; y: number }, other: ShapeGeom, minT = 1e-4): number[] {
  const hits: number[] = [];
  if (other.kind === "circle" || other.kind === "arc") {
    const fx = from.xIn - other.cx;
    const fy = from.yIn - other.cy;
    const b = fx * dir.x + fy * dir.y;
    const c = fx * fx + fy * fy - other.r * other.r;
    const disc = b * b - c;
    if (disc < 0) {
      return hits;
    }
    for (const t of [-b - Math.sqrt(disc), -b + Math.sqrt(disc)]) {
      if (t <= minT) continue;
      const x = from.xIn + dir.x * t - other.cx;
      const y = from.yIn + dir.y * t - other.cy;
      if (other.kind === "circle" || angleContains(other.startRad, other.endRad, normalizeAngle(Math.atan2(y, x)))) {
        hits.push(t);
      }
    }
    return hits;
  }
  for (const [a, b] of geomSegments(other)) {
    const ex = b.xIn - a.xIn;
    const ey = b.yIn - a.yIn;
    const denom = dir.x * ey - dir.y * ex;
    if (Math.abs(denom) < 1e-12) continue;
    const ax = a.xIn - from.xIn;
    const ay = a.yIn - from.yIn;
    const t = (ax * ey - ay * ex) / denom;
    const u = (ax * dir.y - ay * dir.x) / denom;
    if (t > minT && u >= -1e-9 && u <= 1 + 1e-9) {
      hits.push(t);
    }
  }
  return hits;
}

/** Where a circle (cx, cy, r) meets `other`, as angles on that circle. */
export function circleHitAngles(cx: number, cy: number, r: number, other: ShapeGeom): number[] {
  const angles: number[] = [];
  if (other.kind === "circle" || other.kind === "arc") {
    const dx = other.cx - cx;
    const dy = other.cy - cy;
    const d = Math.hypot(dx, dy);
    if (d < 1e-9 || d > r + other.r || d < Math.abs(r - other.r)) {
      return angles;
    }
    const along = (r * r - other.r * other.r + d * d) / (2 * d);
    const half = Math.acos(Math.max(-1, Math.min(1, along / r)));
    const base = Math.atan2(dy, dx);
    for (const angle of [base - half, base + half]) {
      const px = cx + Math.cos(angle) * r - other.cx;
      const py = cy + Math.sin(angle) * r - other.cy;
      if (other.kind === "circle" || angleContains(other.startRad, other.endRad, normalizeAngle(Math.atan2(py, px)))) {
        angles.push(normalizeAngle(angle));
      }
    }
    return angles;
  }
  for (const [a, b] of geomSegments(other)) {
    const dx = b.xIn - a.xIn;
    const dy = b.yIn - a.yIn;
    const fx = a.xIn - cx;
    const fy = a.yIn - cy;
    const A = dx * dx + dy * dy;
    const B = 2 * (fx * dx + fy * dy);
    const C = fx * fx + fy * fy - r * r;
    const disc = B * B - 4 * A * C;
    if (A < 1e-16 || disc < 0) continue;
    for (const t of [(-B - Math.sqrt(disc)) / (2 * A), (-B + Math.sqrt(disc)) / (2 * A)]) {
      if (t < -1e-9 || t > 1 + 1e-9) continue;
      angles.push(normalizeAngle(Math.atan2(fy + dy * t, fx + dx * t)));
    }
  }
  return angles;
}
