import { breakLinePoints } from "../document/break-line.ts";
import type { PlotAction } from "../document/model.ts";
import { planScaleOf } from "../document/pathways.ts";
import { arg, ArgsError, num, parsePairArg, words } from "./args.ts";
import { write, type Command } from "./command-types.ts";
import { findSheetRef } from "./refs.ts";

export const BREAK_LINE_COMMANDS: readonly Command[] = [
  {
    name: "shape break-line",
    usage: "plot shape break-line <job> <sheet> --from x,y --to x,y [--size 1] [--line-weight 0.01] [--line-color 000000]",
    summary:
      "Draw a drafter's break line: a thin line from --from to --to (Viewport inches) with one Z at its middle, the mark for a plan cut short. Put it across walls that leave the Sheet or stop in mid-air, a little past the outer walls each side, so the cut reads as meant. --size scales the Z (1 is 0.12 in long; left out, it is 1, or 2 on a plan at 1/8 in to the foot or smaller). It is one Polyline: move, restyle or delete it like any Shape. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B02"));
        const from = parsePairArg(args, "from", "one end, like 3.5,1");
        const to = parsePairArg(args, "to", "the other end, like 8,1");
        // A plan at 1/8" = 1'-0" or smaller takes a Z twice the size: at 1 it read as a nick in the line (look pass 16).
        const scale = planScaleOf(sheet);
        const size = num(args, "size") ?? (scale !== null && scale <= 1 / 96 + 1e-9 ? 2 : 1);
        if (!(size > 0 && size <= 10)) throw new ArgsError("--size is the Z's scale, from 0.1 to 10.");
        const weightIn = num(args, "line-weight") ?? 0.01;
        const color = words(args, "line-color", "a hex code like 000000") ?? "000000";
        const points = breakLinePoints({ xIn: from.x, yIn: from.y }, { xIn: to.x, yIn: to.y }, size);
        if (points.length === 2) throw new ArgsError("That line is too short for a break mark. Give ends farther apart, or a smaller --size.");
        return [{ type: "drawPolyline", sheetId: sheet.id, points, stroke: { weightIn, color: color.startsWith("#") ? color : `#${color}`, dash: [] } } as PlotAction];
      }),
  },
];
