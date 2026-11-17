import type { PickItem, PlotAction } from "../document/model.ts";
import { createSlot } from "../shell/store.ts";
import type { DeskTool } from "./draw-ui.ts";

/**
 * The edit commands, Rayon's way: what each one needs picked, which points it
 * asks for, the argument pills that take a typed value, and the mode toggles.
 * `edit-command.ts` runs the flow; this file is the table it reads.
 */

/** The tools this slice adds to the desk. The rest were already there. */
/** `ttr` and `ttt`: a Circle tangent to two Shapes and a radius, or to three (AutoCAD's CIRCLE TTR and TTT). */
export type NewEditTool = "extend" | "join" | "explode" | "break" | "divide" | "polar" | "align" | "ttr" | "ttt" | "stretch" | "zoomwindow" | "cropplan" | "lengthen" | "matchprop" | "patharray";

export type EditTool =
  | "move" | "copy" | "rotate" | "scale" | "mirror" | "array" | "offset" | "fillet" | "chamfer"
  | NewEditTool;

export const EDIT_TOOLS: readonly EditTool[] = [
  "move", "copy", "stretch", "rotate", "scale", "mirror", "array", "polar", "patharray", "align", "offset", "fillet", "chamfer",
  "extend", "join", "explode", "break", "divide", "ttr", "ttt", "zoomwindow", "cropplan", "lengthen", "matchprop",
];

export function isEditTool(tool: DeskTool | string): boolean {
  return (EDIT_TOOLS as readonly string[]).includes(tool);
}

/** Tools that work on a pick of Shapes and Devices: select first, or pick after arming. */
export const PICK_TOOLS: readonly EditTool[] = ["move", "copy", "stretch", "rotate", "scale", "mirror", "array", "polar", "patharray", "align", "join", "explode"];

/** Tools that act on one clicked Shape and stay armed for the next, like Trim. */
export const CLICK_TOOLS: readonly EditTool[] = ["extend", "break", "divide", "offset", "fillet", "chamfer", "ttr", "ttt", "lengthen", "matchprop"];

export type ArgKey = "distance" | "angle" | "factor" | "count" | "fill" | "radius" | "length" | "change" | "percent" | "total" | "spacing" | "rows" | "rowgap";

export type ArgFacts = { label: string; unit: "length" | "°" | "×" | "%" | ""; fallback: string };

export const ARGS: Readonly<Record<ArgKey, ArgFacts>> = {
  distance: { label: "Distance", unit: "length", fallback: "" },
  angle: { label: "Angle", unit: "°", fallback: "" },
  factor: { label: "Factor", unit: "×", fallback: "2" },
  count: { label: "Count", unit: "", fallback: "3" },
  fill: { label: "Angle", unit: "°", fallback: "360" },
  radius: { label: "Radius", unit: "length", fallback: "0.25" },
  length: { label: "Length", unit: "length", fallback: "1" },
  // LENGTHEN's Delta, Percent and Total. Blank, a click reports the length, as AutoCAD's first pick does.
  change: { label: "Change", unit: "length", fallback: "" },
  percent: { label: "Percent", unit: "%", fallback: "" },
  total: { label: "Total", unit: "length", fallback: "" },
  spacing: { label: "Spacing", unit: "length", fallback: "" },
  // ARRAYRECT's rows. Rows 1 is the straight Array; blank, the gap comes from the pointer or matches the Distance.
  rows: { label: "Rows", unit: "", fallback: "1" },
  rowgap: { label: "Row gap", unit: "length", fallback: "" },
};

/** Which pills show at each step (step 0 is before the first point). */
export function argsFor(tool: EditTool, step: number, modes: Readonly<Record<string, string>>): ArgKey[] {
  switch (tool) {
    case "zoomwindow":
    case "cropplan":
    case "matchprop":
      return [];
    case "lengthen":
      return modes.lengthen === "percent" ? ["percent"] : modes.lengthen === "total" ? ["total"] : ["change"];
    case "move":
    case "copy":
    case "stretch":
      return step >= 1 ? ["distance", "angle"] : [];
    case "rotate":
      return step >= 1 ? ["angle"] : [];
    case "scale":
      return step >= 1 ? ["factor"] : [];
    case "array":
      return step >= 1 ? ["count", "distance", "angle", "rows", "rowgap"] : [];
    case "polar":
      return step >= 1 ? ["count", "fill"] : [];
    case "offset":
      return ["distance"];
    case "fillet":
    case "ttr":
      return ["radius"];
    case "chamfer":
      return ["distance"];
    case "divide":
      return modes.divide === "length" ? ["length"] : ["count"];
    case "patharray":
      return step < 0 ? [] : modes.patharray === "spacing" ? ["spacing"] : ["count"];
    default:
      return [];
  }
}

export type ModeGroup = { key: string; label: string; letter: string; items: readonly (readonly [string, string])[] };

export const MODES: Partial<Record<EditTool, ModeGroup>> = {
  mirror: { key: "mirror", label: "Mirror keeps", letter: "C", items: [["copy", "Copy"], ["move", "Move"]] },
  array: { key: "array", label: "Spacing", letter: "D", items: [["increment", "Increment"], ["distribute", "Distribute"]] },
  polar: { key: "polar", label: "Copies", letter: "R", items: [["rotate", "Rotate"], ["upright", "Keep upright"]] },
  break: { key: "break", label: "Break at", letter: "B", items: [["gap", "Two points"], ["point", "Point"], ["crossings", "Crossings"]] },
  // ALIGN's "Scale objects based on alignment points? [Yes/No]" (Autodesk Help, "ALIGN (Command)").
  align: { key: "alignscale", label: "Scale", letter: "S", items: [["no", "Don't scale"], ["yes", "Scale to fit"]] },
  divide: { key: "divide", label: "Divide by", letter: "D", items: [["count", "Count"], ["length", "Length"]] },
  // ARRAYPATH's Method: Divide (a count) or Measure (a spacing).
  patharray: { key: "patharray", label: "Place by", letter: "M", items: [["count", "Count"], ["spacing", "Spacing"]] },
  // LENGTHEN's options: DElta, Percent, Total (Autodesk Help, "LENGTHEN (Command)").
  lengthen: { key: "lengthen", label: "Change by", letter: "D", items: [["delta", "Delta"], ["percent", "Percent"], ["total", "Total"]] },
  // AutoCAD's Polyline option: one click rounds or cuts every corner (curve fillet slice).
  fillet: { key: "corners", label: "Corners", letter: "P", items: [["corner", "One corner"], ["polyline", "Whole Polyline"]] },
  chamfer: { key: "corners", label: "Corners", letter: "P", items: [["corner", "One corner"], ["polyline", "Whole Polyline"]] },
};

/** A second toggle beside the first, for the few commands with two choices. */
export const MORE_MODES: Partial<Record<EditTool, ModeGroup>> = {
  // Half a gap at each end is how installers space speakers and strobes down a corridor.
  patharray: { key: "pathends", label: "Ends", letter: "E", items: [["half", "Half gap at ends"], ["ends", "Block on each end"]] },
};

export const ALIGN_ROW: readonly (readonly [string, string])[] = [
  ["left", "Align left"], ["center", "Align centers"], ["right", "Align right"],
  ["top", "Align tops"], ["middle", "Align middles"], ["bottom", "Align bottoms"],
  ["spread-x", "Distribute across"], ["spread-y", "Distribute down"],
];

/** The one-line prompt. Nouns Rayon sets in bold are wrapped by the command bar. */
export function editPromptText(tool: EditTool, input: { picking: boolean; step: number; picked: number; mode?: string; rows?: number }): string {
  if (input.picking && tool === "stretch") {
    // AutoCAD: "Select objects to stretch by crossing-window or crossing-polygon".
    return input.picked > 0 ? `Drag another crossing or press Enter (${input.picked} picked)` : "Drag a crossing window round the points to stretch, then press Enter";
  }
  if (input.picking) {
    return input.picked > 0 ? `Pick more objects or press Enter (${input.picked} picked)` : "Select objects, then press Enter (P picks the previous set; F, WP, CP or ALL)";
  }
  const s = input.step;
  switch (tool) {
    case "move":
    case "copy":
      return s === 0 ? "Pick the start point" : "Pick the end point or type a distance";
    case "stretch":
      return s === 0 ? "Pick the base point" : "Pick the second point or type a distance";
    case "rotate":
      return s === 0 ? "Pick the center point" : "Pick the angle or type it";
    case "scale":
      return s === 0 ? "Pick the base point" : "Pick a point or type the factor";
    case "mirror":
      return s === 0 ? "Pick the first point of the mirror line" : "Pick the second point";
    case "array":
      if (s > 0 && (input.rows ?? 1) > 1) {
        // ARRAYRECT's Unit cell, or the far corner when the grid is spread over a distance.
        return input.mode === "distribute" ? "Pick the far corner of the grid, or type the gaps" : "Pick the corner of the next cell, or type the gaps";
      }
      return s === 0 ? "Pick the base point" : "Pick the spacing point or type a distance";
    case "polar":
      return s === 0 ? "Pick the center point" : "Type the count and angle, then press Enter";
    case "align":
      // AutoCAD's ALIGN: source and destination point pairs; or Plot's edge buttons.
      return s === 0 ? "Pick the first source point, or choose an edge to line up"
        : s === 1 ? "Pick the first destination point"
        : s === 2 ? "Pick the second source point, or press Enter to just move"
        : "Pick the second destination point";
    case "join":
      return "Press Enter to join";
    case "explode":
      return "Press Enter to explode";
    case "extend":
      return "Click near the end to extend";
    case "break":
      // AutoCAD's BREAK: the click that picks the object is the first break point.
      if (input.mode === "point") return "Click the Annotation where it breaks";
      if (input.mode === "crossings") return "Click the Annotation to break where others cross it";
      return s === 0 ? "Click the Annotation at the first break point" : "Click the second break point · F for a new first point, @ for no gap";
    case "divide":
      return "Click the Annotation to divide";
    case "patharray":
      // AutoCAD's MEASURE starts at the end nearer the pick: the tags run from there.
      return s === 0 ? "Click the path near the end where the tags start: a Line, Polyline, Arc or Pathway" : "Type the count or spacing, then press Enter";
    case "offset":
      return s === 0 ? "Click the Annotation to offset, or type a distance first" : "Click the side for the copy";
    case "fillet":
      return s === 0 ? "Pick a Line, Arc, Circle or Polyline side" : "Pick the second Annotation, or the next side";
    case "chamfer":
      return s === 0 ? "Pick a Line or a Polyline side" : "Pick the second Line, or the next side";
    case "ttr":
      return s === 0 ? "Pick the first Annotation the Circle touches" : "Pick the second Annotation, or type the radius first";
    case "ttt":
      return s === 0 ? "Pick the first Annotation the Circle touches" : s === 1 ? "Pick the second Annotation" : "Pick the third Annotation";
    case "lengthen":
      return "Click near the end to change, or type a value first";
    case "matchprop":
      // AutoCAD's MATCHPROP: "Select source object", then "Select destination object(s)".
      return s === 0 ? "Click the source Annotation" : "Click each Annotation to take its properties, Enter to finish";
    case "zoomwindow":
      // AutoCAD's ZOOM Window: "Specify first corner", then "Specify opposite corner".
      return s === 0 ? "Click or drag the first corner of the area to zoom to" : "Click the opposite corner";
    case "cropplan":
      // AutoCAD's XCLIP Rectangular: "Specify first corner", then "Specify opposite corner".
      return s === 0 ? "Click or drag the first corner of the plan to keep" : "Click the opposite corner";
  }
}

/** What `main.ts` lends the edit flow: run one document action as one undo step. */
export type EditHost = {
  /**
   * Applies, saves, repaints, and says `word` in the status. False when the model refused.
   * `then` picks and arms in the same paint: a once command used to paint the desk
   * three times (the change, the pick, Select), 250 ms to 400 ms for one Explode.
   */
  run(action: PlotAction, word: string, step?: { label: string; run: () => void }, then?: { pick?: readonly PickItem[]; tool?: DeskTool }): boolean;
  /** The message line, for a refusal that never reached the model. */
  say(text: string, tone?: "error"): void;
};

export const editHost = createSlot<EditHost>("editHost");
