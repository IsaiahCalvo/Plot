import type { Device } from "./device.ts";
import { distance, projectOnSegment, type Point } from "./geom.ts";
import { hitAt } from "./select.ts";
import { geomSegments, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { apertureInches } from "./snap.ts";
import { trimShapeOn } from "./trim.ts";

/**
 * D#13: the piece a Trim click throws away, shown while the pointer rests on
 * it, as AutoCAD and Rayon light the piece before it goes. It runs the same
 * trim the click runs, on a copy of the Page, and gives back the stretches of
 * the Annotation that the result no longer covers. Null when the click would
 * cut nothing.
 */

/** The same pick box a Trim click uses (model.ts trimApertureIn). */
export function trimPickApertureIn(zoom?: number): number {
  return typeof zoom === "number" && Number.isFinite(zoom) ? Math.max(0.12, apertureInches(zoom, 14)) : 0.12;
}

const STEP_IN = 0.01;
const ON_IN = 0.004;
/** A long side is sampled at most this often, so a hover stays quick on a long Line. */
const MAX_STEPS = 400;

/** Drops the points that sit on a straight run between their neighbours: the path stays the same, shorter. */
function straighten(run: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of run) {
    const a = out[out.length - 2];
    const b = out[out.length - 1];
    if (a && b && Math.abs((b.xIn - a.xIn) * (p.yIn - a.yIn) - (b.yIn - a.yIn) * (p.xIn - a.xIn)) < 1e-9) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

function nearSegments(point: Point, segments: readonly (readonly [Point, Point])[]): boolean {
  return segments.some(([a, b]) => projectOnSegment(point, a, b).distance <= ON_IN);
}

export function trimPreviewRuns(input: { sheet: Sheet; devices: readonly Device[]; point: Point; zoom?: number }): { shapeId: string; runs: Point[][] } | null {
  const apertureIn = trimPickApertureIn(input.zoom);
  let hit: ReturnType<typeof hitAt> = null;
  try {
    hit = hitAt({ sheet: input.sheet, devices: input.devices, xIn: input.point.xIn, yIn: input.point.yIn, kinds: ["shape"], apertureIn });
  } catch {
    return null;
  }
  const source = hit ? input.sheet.shapes.find((shape) => shape.id === hit!.item.id) : undefined;
  if (!source) return null;
  let after: Sheet;
  try {
    after = trimShapeOn(input.sheet, { shapeId: source.id, point: input.point, apertureIn });
  } catch {
    return null;
  }
  const before = new Set(input.sheet.shapes.map((shape) => shape.id));
  const kept: Shape[] = after.shapes.filter((shape) => shape.id === source.id || !before.has(shape.id));
  const keptSegments = kept.flatMap((shape) => geomSegments(shape.geom));
  const runs: Point[][] = [];
  let run: Point[] = [];
  const close = (): void => {
    if (run.length > 1) runs.push(straighten(run));
    run = [];
  };
  for (const [a, b] of geomSegments(source.geom)) {
    const steps = Math.min(MAX_STEPS, Math.max(1, Math.ceil(distance(a, b) / STEP_IN)));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const p = { xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t };
      if (nearSegments(p, keptSegments)) close();
      else run.push(p);
    }
  }
  close();
  return runs.length > 0 ? { shapeId: source.id, runs } : null;
}
