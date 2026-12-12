// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/cmd/modify2/patharray.rs (arraypath). See vendor/cadcraft/README.md.
import { dropDeviceOn, type Device, type Stencil } from "./device.ts";
import type { Point } from "./geom.ts";
import type { Sheet } from "./sheet.ts";
import type { EditPicks } from "./edit-shared.ts";
import { copyPicks, transformPicks, translation, type EditResult } from "./edit-transform.ts";
import { chainLength, chainOfGeom, chainOfPoints, reversedChain, spotAt, type Chain } from "./path-chain.ts";

/**
 * Path array (AutoCAD's ARRAYPATH, and DIVIDE or MEASURE with a Block): many
 * Blocks down a Line, Polyline, Arc, Circle or Pathway, by count or by
 * spacing. The picked Blocks land on the first spot and copies fill the rest,
 * so tags run in order down the path. Each copy is a new Device with the next
 * tag in its Series, as a drop from the Template is.
 *
 * Ends: "half" (the default) leaves half a gap at each end, the way an
 * installer lays out speakers or strobes down a corridor. "ends" puts one
 * Block on each end; with a spacing, the Blocks between sit evenly, no farther
 * apart than the spacing.
 */

export type PathRef = { readonly kind: "shape" | "pathway"; readonly id: string };
export type PathEnds = "half" | "ends";
export type PathArrayInput = { readonly count?: number; readonly spacingIn?: number; readonly ends?: PathEnds };

export const PATH_ARRAY_MAX = 200;
const TOL = 1e-6;

/** The run a Shape or Pathway on the Sheet makes; `reverse` walks it from its far end. */
export function chainOn(sheet: Sheet, path: PathRef, reverse = false): Chain {
  let chain: Chain | null = null;
  if (path.kind === "shape") {
    const shape = sheet.shapes.find((one) => one.id === path.id);
    if (!shape) throw new Error("That Annotation is not on this Page");
    chain = chainOfGeom(shape.geom);
  } else {
    const route = (sheet.pathways ?? []).find((one) => one.id === path.id);
    if (!route) throw new Error("That Pathway is not on this Page");
    chain = chainOfPoints(route.points);
  }
  if (!chain || chainLength(chain) < TOL) throw new Error("Pick a Line, Polyline, Arc, Circle or Pathway as the path");
  return reverse ? reversedChain(chain) : chain;
}

/** Distances along a run of `length` where the Blocks go, first to last. */
export function pathStations(length: number, closed: boolean, input: PathArrayInput): number[] {
  const ends = input.ends ?? "half";
  if (!(length > TOL)) throw new Error("The path has no length");
  let n: number;
  let step: number;
  let first: number;
  if (input.count !== undefined) {
    n = Math.round(input.count);
    if (!(n >= 1) || n > PATH_ARRAY_MAX) throw new Error(`Place 1 to ${PATH_ARRAY_MAX} Blocks`);
    if (closed) {
      step = length / n;
      first = ends === "half" ? step / 2 : 0;
    } else if (ends === "ends") {
      step = n > 1 ? length / (n - 1) : 0;
      first = n > 1 ? 0 : length / 2;
    } else {
      step = length / n;
      first = step / 2;
    }
  } else {
    const spacing = Number(input.spacingIn);
    if (!(spacing > TOL)) throw new Error("Type a spacing above 0");
    if (ends === "ends" && !closed) {
      // One on each end, the rest evenly between, never farther apart than the spacing.
      const gaps = Math.max(1, Math.ceil(length / spacing - TOL));
      n = gaps + 1;
      step = length / gaps;
      first = 0;
    } else {
      // The spacing he typed, as many as fit with at least half a gap at each end.
      n = Math.max(1, Math.floor(length / spacing + TOL));
      step = spacing;
      first = closed ? (ends === "half" ? spacing / 2 : 0) : (length - (n - 1) * spacing) / 2;
    }
    if (n > PATH_ARRAY_MAX) throw new Error(`That makes ${n} Blocks. Place ${PATH_ARRAY_MAX} or fewer.`);
  }
  return Array.from({ length: n }, (_, i) => first + step * i);
}

/** The spots on the Sheet where the Blocks land, first to last. */
export function pathSpots(sheet: Sheet, path: PathRef, input: PathArrayInput & { readonly reverse?: boolean }): Point[] {
  const chain = chainOn(sheet, path, input.reverse === true);
  return pathStations(chainLength(chain), chain.closed, input).map((s) => spotAt(chain, s)!.point);
}

/** Where a pick of Devices is held: one Device's drop point, or the middle of several. */
export function pickAnchor(devices: readonly Device[]): Point | null {
  const pts = devices.flatMap((d) => (d.placement.kind === "placed" ? [{ xIn: d.placement.xIn, yIn: d.placement.yIn }] : []));
  if (pts.length === 0) return null;
  const xs = pts.map((p) => p.xIn);
  const ys = pts.map((p) => p.yIn);
  return { xIn: (Math.min(...xs) + Math.max(...xs)) / 2, yIn: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

export function pathArrayOn(input: {
  sheet: Sheet;
  devices: readonly Device[];
  stencil: Stencil;
  path: PathRef;
  options: PathArrayInput & { readonly reverse?: boolean };
  /** The picked Devices: they move to the first spot. */
  picks?: EditPicks;
  /** Or a Block from the Template, dropped new at every spot. */
  blockId?: string;
}): EditResult {
  const spots = pathSpots(input.sheet, input.path, input.options);
  if (input.blockId) {
    let devices = input.devices;
    const made: string[] = [];
    for (const spot of spots) {
      devices = dropDeviceOn({ stencil: input.stencil, devices, sheet: input.sheet, blockId: input.blockId, xIn: spot.xIn, yIn: spot.yIn });
      made.push(devices[devices.length - 1]!.id);
    }
    return { sheet: input.sheet, devices, picked: { shapes: [], devices: made } };
  }
  const placed = (input.picks?.devices ?? []).filter((d) => d.placement.kind === "placed" && d.placement.sheetId === input.sheet.id);
  const anchor = pickAnchor(placed);
  if (!anchor) throw new Error("Pick a Block to place along the path");
  const picks: EditPicks = { shapes: [], devices: placed };
  const offsets = spots.map((spot) => translation(spot.xIn - anchor.xIn, spot.yIn - anchor.yIn));
  const moved = transformPicks({ sheet: input.sheet, devices: input.devices, picks, placement: offsets[0]! });
  if (offsets.length === 1) return moved;
  const copies = copyPicks({ sheet: moved.sheet, devices: moved.devices, stencil: input.stencil, picks, placements: offsets.slice(1) });
  return { sheet: copies.sheet, devices: copies.devices, picked: { shapes: [], devices: [...moved.picked.devices, ...copies.picked.devices] } };
}
