import type { Device, Stencil } from "./device.ts";
import type { Point } from "./geom.ts";
import type { EditPicks } from "./edit-shared.ts";
import { copyPicks, transformPicks, translation, type EditResult, type Placement } from "./edit-transform.ts";
import type { PickItem } from "./select.ts";
import { stretchShape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * AutoCAD's STRETCH ("STRETCH (Command)", Autodesk Help): "Objects that are
 * partially enclosed by a crossing window are stretched. Objects that are
 * completely enclosed within the crossing window, or that are selected
 * individually, are moved rather than stretched." Only the vertices and
 * endpoints inside the crossing move. A Device is a block: it cannot be
 * stretched, so it moves when its insertion point is inside.
 */

/** Is the point inside the crossing window (a polygon: four corners, turned with the view)? */
export function insideWindow(window: readonly Point[], point: Point): boolean {
  let inside = false;
  for (let i = 0, j = window.length - 1; i < window.length; j = i, i += 1) {
    const a = window[i]!, b = window[j]!;
    if (a.yIn > point.yIn !== b.yIn > point.yIn && point.xIn < ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) inside = !inside;
  }
  // On the edge counts as inside, as a vertex sitting on the window line is caught.
  return inside || window.some((a, i) => {
    const b = window[(i + 1) % window.length]!;
    const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    if (len < 1e-9) return false;
    const cross = Math.abs((b.xIn - a.xIn) * (point.yIn - a.yIn) - (b.yIn - a.yIn) * (point.xIn - a.xIn)) / len;
    const t = ((point.xIn - a.xIn) * (b.xIn - a.xIn) + (point.yIn - a.yIn) * (b.yIn - a.yIn)) / (len * len);
    return cross < 1e-6 && t >= 0 && t <= 1;
  });
}

/** The placement that stretches: points inside the window move by (dx, dy), the rest stay. */
export function stretching(window: readonly Point[], dxIn: number, dyIn: number): Placement {
  const inside = (point: Point): boolean => insideWindow(window, point);
  return {
    shape: (shape) => stretchShape(shape, inside, dxIn, dyIn),
    point: (point) => (inside(point) ? { xIn: point.xIn + dxIn, yIn: point.yIn + dyIn } : point),
  };
}

/** Split the pick: what he clicked on its own moves whole, the rest stretches by the window. */
export function splitStretch(picks: EditPicks, whole: readonly PickItem[], window: readonly Point[] | null): { whole: EditPicks; stretched: EditPicks } {
  const keep = (kind: PickItem["kind"]) => new Set(whole.filter((item) => item.kind === kind).map((item) => item.id));
  // No window: nothing can stretch, so all of it moves (STRETCH with only single picks).
  if (!window || window.length < 3) return { whole: picks, stretched: { shapes: [], devices: [], pathways: [] } };
  const shapes = keep("shape"), devices = keep("device"), pathways = keep("pathway");
  return {
    whole: { shapes: picks.shapes.filter((s) => shapes.has(s.id)), devices: picks.devices.filter((d) => devices.has(d.id)), pathways: (picks.pathways ?? []).filter((p) => pathways.has(p.id)) },
    stretched: { shapes: picks.shapes.filter((s) => !shapes.has(s.id)), devices: picks.devices.filter((d) => !devices.has(d.id)), pathways: (picks.pathways ?? []).filter((p) => !pathways.has(p.id)) },
  };
}

export function stretchPicks(input: { sheet: Sheet; devices: readonly Device[]; picks: EditPicks; whole: readonly PickItem[]; window: readonly Point[] | null; dxIn: number; dyIn: number; stencil?: Stencil }): EditResult {
  const split = splitStretch(input.picks, input.whole, input.window);
  if (input.stencil) {
    // A grip Stretch with Copy (Autodesk, "To Create Copies in Any Grip Mode"): the originals stay
    // and a stretched copy is left, as a Line copied from its end grip runs from the same far end.
    const whole = copyPicks({ sheet: input.sheet, devices: input.devices, stencil: input.stencil, picks: split.whole, placements: [translation(input.dxIn, input.dyIn)] });
    const stretched = input.window && input.window.length >= 3
      ? copyPicks({ sheet: whole.sheet, devices: whole.devices, stencil: input.stencil, picks: split.stretched, placements: [stretching(input.window, input.dxIn, input.dyIn)] })
      : null;
    const last = stretched ?? whole;
    return {
      sheet: last.sheet,
      devices: last.devices,
      picked: {
        shapes: [...whole.picked.shapes, ...(stretched?.picked.shapes ?? [])],
        devices: [...whole.picked.devices, ...(stretched?.picked.devices ?? [])],
        pathways: [...(whole.picked.pathways ?? []), ...(stretched?.picked.pathways ?? [])],
      },
    };
  }
  const moved = transformPicks({ sheet: input.sheet, devices: input.devices, picks: split.whole, placement: translation(input.dxIn, input.dyIn) });
  const done = input.window && input.window.length >= 3
    ? transformPicks({ sheet: moved.sheet, devices: moved.devices, picks: split.stretched, placement: stretching(input.window, input.dxIn, input.dyIn) })
    : moved;
  return {
    sheet: done.sheet,
    devices: done.devices,
    picked: {
      shapes: input.picks.shapes.map((s) => s.id),
      devices: input.picks.devices.map((d) => d.id),
      pathways: (input.picks.pathways ?? []).map((p) => p.id),
    },
  };
}
