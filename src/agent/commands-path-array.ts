import type { PlotAction } from "../document/model.ts";
import type { PathRef } from "../document/edit-path-array.ts";
import { planScaleOf } from "../document/enlarged-plans.ts";
import { parseWorldInches } from "../document/scale.ts";
import { holdsDevices, notAFloorPlanMessage, type Sheet } from "../document/sheet.ts";
import { ArgsError, bool, flag, num, type Args } from "./args.ts";
import { write, type Command } from "./command-types.ts";
import { findBlockRef, findDeviceRef, findPathwayRef, findSheetRef } from "./refs.ts";
import type { PlotDocument } from "../document/model.ts";

/**
 * `device along`: the desk's Path array (edit-path-array.ts) for an agent.
 * Devices named move to the first spot and copies fill the rest; --block drops
 * new ones. Tags run in order down the path.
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
];
