import { canFill, cleanFillStyle, fillOf, fillWord, type FillStyleInput } from "../document/fill-style.ts";
import { DEFAULT_REGION_FILL } from "../document/hatch-fill.ts";
import type { ShapeStyleEdit } from "../document/fill-style-actions.ts";
import { HATCH_PATTERNS, hatchPattern } from "../document/hatch.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { allSheets, type Sheet } from "../document/sheet.ts";
import type { Shape } from "../document/shapes.ts";
import { arg, ArgsError, flag, num, parsePairArg, words, type Args } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { findSheetRef } from "./refs.ts";

/**
 * Shapes' look from the command line, as the Style panel sets it: a closed
 * shape's Fill (None, Solid, or a Hatch with its pattern, color, scale and
 * angle) and every shape's outline color, weight and dash. One command is one
 * undo step, however many shapes it names.
 */

const DASH: Readonly<Record<string, readonly number[]>> = { solid: [], dash: [0.08, 0.05], dashdot: [0.12, 0.04, 0.02, 0.04] };

function shapeRow(shape: Shape) {
  const fill = fillOf(shape);
  return {
    id: shape.id,
    kind: shape.geom.kind,
    fill: canFill(shape) ? { ...fill, word: fillWord(fill) } : null,
    outline: { color: shape.stroke.color, weightIn: shape.stroke.weightIn, dash: shape.stroke.dash },
  };
}

/** Each id (or a unique start of one, 4 characters or more) with the Sheet it is on. */
function findShapes(document: PlotDocument, list: string): { sheet: Sheet; ids: string[] }[] {
  const wanted = list.split(",").map((id) => id.trim()).filter(Boolean);
  if (wanted.length === 0) throw new ArgsError("Give the shape ids, comma separated (plot shape list shows them).");
  const sheets = allSheets(document);
  const bySheet = new Map<Sheet, string[]>();
  for (const want of wanted) {
    const hits = sheets.flatMap((sheet) => sheet.shapes.filter((s) => s.id === want || (want.length >= 4 && s.id.startsWith(want))).map((s) => ({ sheet, id: s.id })));
    const exact = hits.filter((hit) => hit.id === want);
    const found = exact.length === 1 ? exact : hits;
    if (found.length === 0) throw new ArgsError(`There is no shape ${want}. Run plot shape list <job> <sheet> for the ids.`);
    if (found.length > 1) throw new ArgsError(`${want} starts ${found.length} shapes. Give more of the id.`);
    const hit = found[0]!;
    bySheet.set(hit.sheet, [...(bySheet.get(hit.sheet) ?? []), hit.id]);
  }
  return [...bySheet.entries()].map(([sheet, ids]) => ({ sheet, ids }));
}

function fillEdit(args: Args): FillStyleInput | undefined {
  const kind = words(args, "fill", "none, solid or hatch:NAME");
  const color = words(args, "fill-color", "a hex code like 1e6fd9");
  const scale = num(args, "hatch-scale");
  const angle = num(args, "hatch-angle");
  if (kind === undefined && color === undefined && scale === undefined && angle === undefined) return undefined;
  const out: { -readonly [K in keyof FillStyleInput]: FillStyleInput[K] } = {};
  if (kind !== undefined) {
    const lower = kind.toLowerCase();
    if (lower === "none" || lower === "solid") out.kind = lower;
    else if (lower === "hatch" || lower.startsWith("hatch:")) {
      out.kind = "hatch";
      const name = kind.slice(6).trim();
      if (name) {
        if (!hatchPattern(name)) throw new ArgsError(`Plot has no hatch called ${name}. It has: ${HATCH_PATTERNS.map((p) => p.name).join(", ")}.`);
        out.pattern = name;
      }
    } else throw new ArgsError(`--fill takes none, solid or hatch:NAME (like hatch:ANSI31), not "${kind}".`);
  }
  if (color !== undefined) out.color = color;
  if (scale !== undefined) out.scale = scale;
  if (angle !== undefined) out.angleDeg = angle;
  return out;
}

function strokeEdit(args: Args): ShapeStyleEdit["stroke"] {
  const color = words(args, "line-color", "a hex code like 16324f");
  const weightIn = num(args, "line-weight");
  const dashWord = words(args, "line-dash", "solid, dash or dashdot");
  if (color === undefined && weightIn === undefined && dashWord === undefined) return undefined;
  const dash = dashWord === undefined ? undefined : DASH[dashWord.toLowerCase()];
  if (dashWord !== undefined && !dash) throw new ArgsError(`--line-dash takes solid, dash or dashdot, not "${dashWord}".`);
  return { ...(color !== undefined ? { color } : {}), ...(weightIn !== undefined ? { weightIn } : {}), ...(dash ? { dash } : {}) };
}

export const SHAPE_COMMANDS: Command[] = [
  {
    name: "shape list",
    usage: "plot shape list <job> <sheet>",
    summary: "The shapes drawn on one Sheet: id, kind, Fill (for shapes with an inside) and outline color, weight and dash.",
    run: (ctx, args) => read(ctx, args, (doc) => findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).shapes.map(shapeRow)),
  },
  {
    name: "shape hatches",
    usage: "plot shape hatches",
    summary: "The hatch patterns a Fill can use (AutoCAD .pat names, from ezdxf), with their plain names.",
    run: () => HATCH_PATTERNS.map((p) => ({ name: p.name, label: p.label })),
  },
  {
    name: "shape hatch",
    usage: "plot shape hatch <job> <sheet> --at x,y [--fill solid|hatch:ANSI31] [--fill-color 555555] [--hatch-scale 0.5] [--hatch-angle 45]",
    summary:
      "Fill the area that lines, polylines, circles, arcs or Walls close around --at (Viewport inches), as the Hatch tool (H) does: islands inside stay empty, and the area gets no outline. One undo step. With no --fill it lays ANSI31 at 0.5. It does not follow its edges later: move a line, then hatch again.",
    run: (ctx, args) => {
      const at = parsePairArg(args, "at", "a spot inside the area, like 10,8");
      const fill = fillEdit(args);
      const steps = (doc: PlotDocument): PlotAction[] => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const fillStyle = fill ? cleanFillStyle(fill, DEFAULT_REGION_FILL) : undefined;
        return [{ type: "drawHatch", sheetId: sheet.id, at: { xIn: at.x, yIn: at.y }, ...(fillStyle ? { fillStyle } : {}) }];
      };
      const result = write(ctx, args, steps, "Hatch");
      if (flag(args, "dry-run")) return result;
      return { ...result, shape: read(ctx, args, (doc) => shapeRow(findSheetRef(doc, arg(args, 1, "")).shapes.at(-1)!)) };
    },
  },
  {
    name: "shape style",
    usage: "plot shape style <job> <ids> [--fill none|solid|hatch:ANSI31] [--fill-color 1e6fd9] [--hatch-scale 0.5] [--hatch-angle 45] [--line-color 16324f] [--line-weight 0.02] [--line-dash solid|dash|dashdot]",
    summary:
      "Set shapes' Fill and outline, as the Style panel does: one undo step for every id (comma separated; a unique start of an id works). The Fill goes on shapes with an inside (walls, rectangles, circles, clouds, closed polygons); the outline on all. Hex codes may leave out the # (a shell reads # as a comment). Hatch scale 1 is the pattern's own size on paper (ANSI31 lines 1/8 in apart), from 0.05 to 20; the angle turns it.",
    run: (ctx, args) => {
      const fill = fillEdit(args);
      const stroke = strokeEdit(args);
      if (!fill && !stroke) throw new ArgsError("Say what to change: --fill, --fill-color, --hatch-scale, --hatch-angle, --line-color, --line-weight or --line-dash.");
      const style: ShapeStyleEdit = { ...(fill ? { fill } : {}), ...(stroke ? { stroke } : {}) };
      const steps = (doc: PlotDocument): PlotAction[] =>
        findShapes(doc, arg(args, 1, "the shape ids")).map(({ sheet, ids }) => ({ type: "setShapeStyle", sheetId: sheet.id, shapeIds: ids, style }));
      const result = write(ctx, args, steps, "Change Style");
      return { ...result, ...(flag(args, "dry-run") ? {} : { shapes: read(ctx, args, (doc) => findShapes(doc, arg(args, 1, "")).flatMap(({ sheet, ids }) => sheet.shapes.filter((s) => ids.includes(s.id)).map(shapeRow))) }) };
    },
  },
];
