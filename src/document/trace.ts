import { MIN_SEGMENT_IN, type Point } from "./geom.ts";
import { isLayerHidden, isLayerLocked } from "./layers.ts";
import { parsePolylineFill, type PolylineFill } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import type { Underlay } from "./underlay.ts";

/**
 * Trace: EDC often has no architect drawing, so Isaiah places a Google Earth
 * view of the school and draws its outline over it. Two settings ride on the
 * Underlay, both optional so every older job opens as it was:
 *
 * - `axisDeg`: the building's main axis, taken from the first edge he traces.
 *   Line, Wall, Polyline and Polygon then square to it and its perpendicular,
 *   the way they square to the page on a plan that is not turned.
 * - `hideOnPrint`: the issued PDF leaves the photo out and prints only what he
 *   drew, in black. The desk still shows the photo.
 */
export type UnderlayTrace = {
  /** Degrees on the page (y down), 0 to under 90. */
  readonly axisDeg?: number;
  readonly hideOnPrint?: boolean;
};

export type UnderlayTracePatch = {
  /** A number sets the axis; null clears it; missing leaves it. */
  readonly axisDeg?: number | null;
  readonly hideOnPrint?: boolean;
};

/** An axis at any angle, folded into 0 to under 90: a square building has four sides alike. */
export function normalizeAxisDeg(deg: number): number {
  if (!Number.isFinite(deg)) {
    throw new Error("The building's angle needs a number.");
  }
  const folded = ((deg % 90) + 90) % 90;
  const rounded = Math.round(folded * 100) / 100;
  return rounded >= 90 ? 0 : rounded;
}

/** The axis one traced edge sets, or null when the edge is too short to read. */
export function axisFromEdge(a: Point, b: Point): number | null {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  if (Math.hypot(dx, dy) < MIN_SEGMENT_IN) {
    return null;
  }
  return normalizeAxisDeg((Math.atan2(dy, dx) * 180) / Math.PI);
}

export function parseUnderlayTrace(value: unknown): UnderlayTrace | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const record = value as { axisDeg?: unknown; hideOnPrint?: unknown };
  const axis = typeof record.axisDeg === "number" && Number.isFinite(record.axisDeg) ? normalizeAxisDeg(record.axisDeg) : undefined;
  const trace: UnderlayTrace = {
    ...(axis !== undefined ? { axisDeg: axis } : {}),
    ...(record.hideOnPrint === true ? { hideOnPrint: true } : {}),
  };
  return Object.keys(trace).length > 0 ? trace : undefined;
}

export function traceOf(underlay: Underlay | null | undefined): UnderlayTrace {
  return parseUnderlayTrace(underlay?.trace) ?? {};
}

export function withUnderlayTrace(underlay: Underlay, patch: UnderlayTracePatch): Underlay {
  const was = traceOf(underlay);
  const axisDeg = patch.axisDeg === undefined ? was.axisDeg : patch.axisDeg === null ? undefined : normalizeAxisDeg(patch.axisDeg);
  const hideOnPrint = patch.hideOnPrint === undefined ? was.hideOnPrint : patch.hideOnPrint;
  const trace = parseUnderlayTrace({ axisDeg, hideOnPrint });
  const { trace: _old, ...rest } = underlay;
  return trace ? { ...rest, trace } : rest;
}

/** The building axis drawing tools square to on this Sheet, or null for the page's own. */
export function sheetAxisDeg(sheet: Sheet): number | null {
  const axis = traceOf(sheet.viewport.underlay).axisDeg;
  return axis === undefined ? null : axis;
}

/** True when the issued PDF shows this Sheet's Underlay: there is one, its Layer is on, and he did not hide it for print. */
export function underlayPrints(sheet: Sheet): boolean {
  const underlay = sheet.viewport.underlay;
  if (!underlay || isLayerHidden(sheet.layerStates, underlay.layerId)) {
    return false;
  }
  return traceOf(underlay).hideOnPrint !== true;
}

/**
 * The angle (radians, page y down) a segment from `from` toward `cursor` locks
 * to: the axis and its perpendicular, or `stepDeg` steps from the axis. Null
 * when the pointer leans more than `lockDeg` off every step.
 */
export function lockToAxis(input: { from: Point; cursor: Point; axisDeg: number; stepDeg: number; lockDeg: number | null }): number | null {
  const dx = input.cursor.xIn - input.from.xIn;
  const dy = input.cursor.yIn - input.from.yIn;
  if (Math.hypot(dx, dy) < MIN_SEGMENT_IN) {
    return null;
  }
  const angle = Math.atan2(dy, dx);
  const axis = (input.axisDeg * Math.PI) / 180;
  const step = (input.stepDeg * Math.PI) / 180;
  const locked = Math.round((angle - axis) / step) * step + axis;
  if (input.lockDeg !== null && Math.abs(angle - locked) > (input.lockDeg * Math.PI) / 180) {
    return null;
  }
  return locked;
}

/** What drawn lines square to, said plainly: "The page", or "The building, 12°". */
export function axisWords(axisDeg: number | null): string {
  if (axisDeg === null) {
    return "The page";
  }
  const shown = axisDeg > 45 ? axisDeg - 90 : axisDeg;
  return `The building, ${Math.abs(shown).toFixed(1).replace(/\.0$/, "")}°`;
}

/**
 * Fill on the picked closed Polylines; anything else picked is left alone.
 * Throws when none of the picks can hold a fill, or one is on a locked Layer.
 */
export function withShapeFill(sheet: Sheet, shapeIds: readonly string[], fill: PolylineFill | "none"): Sheet {
  const ids = new Set(shapeIds);
  const targets = sheet.shapes.filter((shape) => ids.has(shape.id) && shape.geom.kind === "polyline" && shape.geom.closed);
  if (targets.length === 0) {
    throw new Error("Pick a Polygon to fill");
  }
  if (targets.some((shape) => isLayerLocked(sheet.layerStates, shape.layerId))) {
    throw new Error("That Annotation is on a locked Layer");
  }
  const next = fill === "none" ? undefined : parsePolylineFill(fill);
  return {
    ...sheet,
    shapes: sheet.shapes.map((shape) => {
      if (!ids.has(shape.id) || shape.geom.kind !== "polyline" || !shape.geom.closed) {
        return shape;
      }
      const { fill: _old, ...geom } = shape.geom;
      return { ...shape, geom: next ? { ...geom, fill: next } : geom };
    }),
  };
}
