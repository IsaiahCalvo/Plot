import type { PlotAction } from "../document/model.ts";
import type { PathRef } from "../document/edit-path-array.ts";
import { planScaleOf } from "../document/enlarged-plans.ts";
import { parseWorldInches } from "../document/scale.ts";
import { holdsDevices, notAFloorPlanMessage, type Sheet } from "../document/sheet.ts";
import { ArgsError, bool, flag, num, type Args } from "./args.ts";
import { gridRefusal } from "../document/edit-grid-array.ts";
import { write, type Command } from "./command-types.ts";
import { findBlockRef, findDeviceRef, findPathwayRef, findSheetRef } from "./refs.ts";
import type { PlotDocument } from "../document/model.ts";

/**
 * `device along`: the desk's Path array (edit-path-array.ts) for an agent.
 * Devices named move to the first spot and copies fill the rest; --block drops
 * new ones. Tags run in order down the path. `device grid`: the desk's Array
 * with Rows (edit-grid-array.ts), copies tagged in reading order.
 */

const USAGE = "plot device along <job> (<device...> | --block PA --sheet B01) --path (B01/1 | <shape id>) (--count 6 | --every 20') [--ends half|ends] [--reverse] [--dry-run]";

function pathOf(doc: PlotDocument, ref: string, sheetHint: Sheet | null): { sheet: Sheet; path: PathRef } {
  if (sheetHint) {
    const shape = sheetHint.shapes.find((one) => one.id === ref.trim());
    if (shape) return { sheet: sheetHint, path: { kind: "shape", id: shape.id } };
  }
  const route = findPathwayRef(doc, ref);
  return { sheet: route.sheet, path: { kind: "pathway", id: route.pathway.id } };
}

const GRID_USAGE = "plot device grid <job> <device...> --rows 3 --cols 4 --row-gap 20' --col-gap 25' [--up] [--left] [--angle 0] [--dry-run]";

/** A gap in real feet on the scaled plan, as paper inches. */
function gapIn(args: Args, name: string, sheet: Sheet): number | undefined {
  const text = flag(args, name);
  if (text === undefined) return undefined;
  const scale = planScaleOf(sheet);
  if (!scale) throw new ArgsError("This plan has no scale, so feet can't be read. Set its Drawing Scale first.");
  const inches = parseWorldInches(text) * scale;
  if (!(inches > 0)) throw new ArgsError(`--${name} takes a gap above 0, like 20' or 20'-6"`);
  return inches;
}

function spacingIn(args: Args, sheet: Sheet): number | undefined {
  const every = flag(args, "every");
  if (every === undefined) return undefined;
  const scale = planScaleOf(sheet);
  if (!scale) throw new ArgsError("This plan has no scale, so feet can't be read. Set its Drawing Scale first, or use --count.");
  return parseWorldInches(every) * scale;
}

export const PATH_ARRAY_COMMANDS: Command[] = [
  {
    name: "device along",
    usage: USAGE,
    summary: "Place Devices along a line, polyline, arc, circle or Pathway, by --count or --every (real feet on the scaled plan). The Devices named move to the first spot and copies fill the rest; --block drops new ones of that Block. Ends: half (default) leaves half a gap at each end, as for speakers down a corridor; ends puts one on each end. Tags run in order from the path's start, or its far end with --reverse. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const blockRef = flag(args, "block");
        const refs = args.positional.slice(1);
        if (!blockRef && refs.length === 0) throw new ArgsError("Name the Devices to place, like C-1-01, or give --block");
        const devices = refs.map((ref) => findDeviceRef(doc, ref));
        const first = devices[0]?.placement;
        const home = first?.kind === "placed" ? findSheetRef(doc, first.sheetId) : flag(args, "sheet") ? findSheetRef(doc, flag(args, "sheet")!) : null;
        const pathRef = flag(args, "path");
        if (!pathRef) throw new ArgsError("Give --path: a Pathway like B01/1, or a shape id from plot shape list");
        const { sheet, path } = pathOf(doc, pathRef, home);
        if (!holdsDevices(sheet)) throw new ArgsError(notAFloorPlanMessage(doc, sheet, "Place"));
        if (devices.some((d) => d.placement.kind !== "placed" || d.placement.sheetId !== sheet.id)) {
          throw new ArgsError(`The Devices and the path must be on the same Sheet (${sheet.id})`);
        }
        const count = num(args, "count");
        const spacing = spacingIn(args, sheet);
        if ((count === undefined) === (spacing === undefined)) throw new ArgsError("Give --count or --every, one of them");
        const ends = flag(args, "ends") ?? "half";
        if (ends !== "half" && ends !== "ends") throw new ArgsError("--ends is half or ends");
        const action: PlotAction = {
          type: "editVerb",
          sheetId: sheet.id,
          edit: {
            verb: "pathArray",
            items: devices.map((d) => ({ kind: "device" as const, id: d.id })),
            path,
            ...(count !== undefined ? { count } : { spacingIn: spacing }),
            ends,
            ...(bool(args, "reverse") ? { reverse: true } : {}),
            ...(blockRef ? { blockId: findBlockRef(doc, blockRef).id } : {}),
          },
        };
        return [action];
      }, "Place Devices along a path"),
  },
  {
    name: "device grid",
    usage: GRID_USAGE,
    summary: "Copy Devices into a grid of rows and columns, as the desk's Array with Rows does (AutoCAD's ARRAYRECT): for ceiling speakers, WAPs or smoke detectors. --col-gap and --row-gap are real feet on the scaled plan; columns run right and rows run down from the Devices named, or left and up with --left and --up; --angle turns the grid (degrees counter-clockwise). Each copy is a new Device, tagged in reading order: top row first, left to right. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const refs = args.positional.slice(1);
        if (refs.length === 0) throw new ArgsError("Name the Devices to copy, like C-1-01");
        const devices = refs.map((ref) => findDeviceRef(doc, ref));
        const first = devices[0]!.placement;
        if (first.kind !== "placed") throw new ArgsError(`${devices[0]!.name} is not on a plan`);
        const sheet = findSheetRef(doc, first.sheetId);
        if (devices.some((d) => d.placement.kind !== "placed" || d.placement.sheetId !== sheet.id)) {
          throw new ArgsError(`The Devices must all be on one Sheet (${sheet.id})`);
        }
        const rows = num(args, "rows") ?? 1;
        const cols = num(args, "cols") ?? 1;
        const why = gridRefusal(cols, rows);
        if (why) throw new ArgsError(why);
        const colGap = cols > 1 ? gapIn(args, "col-gap", sheet) : 0;
        const rowGap = rows > 1 ? gapIn(args, "row-gap", sheet) : 0;
        if (colGap === undefined) throw new ArgsError("Give --col-gap, the gap between columns, like 25'");
        if (rowGap === undefined) throw new ArgsError("Give --row-gap, the gap between rows, like 20'");
        const deg = num(args, "angle") ?? 0;
        const rad = (deg * Math.PI) / 180;
        const sx = bool(args, "left") ? -1 : 1;
        const sy = bool(args, "up") ? -1 : 1;
        const col = { dxIn: Math.cos(rad) * sx * colGap, dyIn: -Math.sin(rad) * sx * colGap };
        const row = { dxIn: Math.sin(rad) * sy * rowGap, dyIn: Math.cos(rad) * sy * rowGap };
        const items = devices.map((d) => ({ kind: "device" as const, id: d.id }));
        const action: PlotAction = { type: "editVerb", sheetId: sheet.id, edit: { verb: "array", items, dxIn: col.dxIn, dyIn: col.dyIn, count: cols, rows, rowDxIn: row.dxIn, rowDyIn: row.dyIn } };
        return [action];
      }, "Array Devices in a grid"),
  },
];
