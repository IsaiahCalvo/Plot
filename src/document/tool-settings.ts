import { annotationTools } from "./annotationTools.ts";
import { asPrinted, onThisPaper } from "./line-weight.ts";
import { defaultStroke, isTextRow, MAX_WEIGHT_IN, MIN_WEIGHT_IN, type StrokeStyle, type TextRow } from "./shapes.ts";
import { parseTextBackground, type TextBackground } from "./text-background.ts";
import { parseFillStyle, type FillStyle } from "./fill-style.ts";
import { parseLineEnds, type LineEnds } from "./line-ends.ts";
import { isCalloutHead, type CalloutHead } from "./callout-head.ts";
import { isPenType, OFFERED_PEN_TYPES, type PenType } from "./pen-type.ts";
import { parseWordMarks, type WordMarks } from "./word-marks.ts";
import { parseTextSize } from "./text-size.ts";
import { SHIFT_STEP_CHOICES, SHIFT_STEP_DEG } from "./geom.ts";

/**
 * Tool settings: how each drawing tool draws next, and his saved Tool sets.
 * They belong to the person, not the job, so they live in one file beside the
 * job folders (the Typicals library's place), never in a .plt.
 *
 * Paint per tool is Survey's model (`DEFAULT_TOOL_PREFERENCES`): arming a tool
 * loads the paint it drew with last, and a change writes back to that tool only.
 * Tool sets are Walkthu's (`favorite-tools-store.ts`): named lists of presets,
 * each one a tool plus its full paint.
 */

export const TOOL_SETTINGS_FILE = "plot-tool-settings.json";

/** The drawing tools that remember their own paint. */
export const PAINT_TOOLS = [
  "line", "arrow", "polyline", "polygon", "rectangle", "circle", "arc", "spline",
  "pen", "highlighter", "freehand", "cloud", "text", "callout", "hatch",
] as const;
export type PaintTool = (typeof PAINT_TOOLS)[number];

export function isPaintTool(tool: string): tool is PaintTool {
  return (PAINT_TOOLS as readonly string[]).includes(tool);
}

/** Whose paint a tool draws in: a tangent Circle (TTR, TTT) is a Circle. */
export function paintToolOf(tool: string): string {
  return tool === "ttr" || tool === "ttt" ? "circle" : tool;
}

/** Text box and Callout also carry what sits behind their words. */
export type ToolPaint = WordMarks & {
  readonly stroke: StrokeStyle;
  readonly background?: TextBackground;
  /** A closed shape's Fill (polygon, rectangle, circle, cloud). Absent is None. */
  readonly fill?: FillStyle;
  /** The line style is Cloud (rectangle, circle, polygon). */
  readonly border?: "cloud";
  /** A Text box or Callout's size, canvas points (text-size.ts). Absent is 6.29 pt on 11x17. */
  readonly sizePt?: number;
  /** The Line and Arrow tools' ends. Absent: the tool's own (line-ends.ts). */
  readonly ends?: LineEnds;
  /** A Text box or Callout starts bold. */
  readonly bold?: true;
  /** Which side its words keep to. Absent is left. */
  readonly align?: "center" | "right";
  /** Where they sit up and down. Absent: as `textRowOf` draws a new one. */
  readonly valign?: TextRow;
  /** What the next Callout's arrow has at its tip. Absent is Filled. */
  readonly head?: Exclude<CalloutHead, "solid">;
  /** The Pen tool's type. Absent is Basic. */
  readonly pen?: Exclude<PenType, "basic">;
  /** The next Polyline bends through its corners. */
  readonly curve?: true;
};

/** The tools whose shapes have an inside, so their next shape takes a Fill. */
export const FILL_TOOLS: readonly PaintTool[] = ["polygon", "rectangle", "circle", "cloud", "hatch"];

export type ToolPreset = {
  readonly id: string;
  readonly tool: PaintTool;
  readonly label: string;
  readonly paint: ToolPaint;
};

export type ToolSet = {
  readonly id: string;
  readonly name: string;
  readonly presets: readonly ToolPreset[];
};

export type ToolSettings = {
  readonly version: 1;
  readonly paint: Readonly<Partial<Record<PaintTool, ToolPaint>>>;
  readonly toolSets: readonly ToolSet[];
  readonly activeSetId: string;
  /** Takeoff's polar lock: a segment within a few degrees of a 45° step locks to it. Absent is off. */
  readonly polarLock?: boolean;
  /** Snapping is off. It stays off after a reload, in every job. */
  readonly snapOff?: boolean;
  /** Snap marks he turned off in the Snap menu (snap-curves.ts), such as "quadrant". Absent: all on. */
  readonly snapKindsOff?: readonly string[];
  /** F11, object snap tracking: resting on a snap point acquires it. Absent is on. */
  readonly objectTrack?: false;
  /** F10, polar tracking: guides every `polarDeg` from the point being placed from. Absent is on. */
  readonly polarTrack?: false;
  /** The polar increment in degrees, one of `POLAR_STEPS`. Absent is 15. */
  readonly polarDeg?: number;
  /** F8, AutoCAD's Ortho: points and moves go only square to the plan. Absent is off. Never on with polar tracking. */
  readonly ortho?: true;
  /** Polar guides measure from the line just drawn (CADCraft's relative polar). Absent is off. */
  readonly polarRelative?: true;
  /** PolarSnap: on a guide the pointer steps by `polarSnapStep`. Absent is off. */
  readonly polarSnap?: true;
  /** Which step of `POLAR_SNAP_FEET` (a scaled Page) or `POLAR_SNAP_PAPER_IN` (no scale). Absent is 1. */
  readonly polarSnapStep?: number;
  /** Settings' Shift snap angle: 45 or 90. Absent is 15, as Survey's. */
  readonly shiftStepDeg?: number;
  /** Settings' Hold to shape is off: a sketch held still stays ink. Absent is on. */
  readonly holdToShapeOff?: true;
  /** Settings' Units: where Set scale starts. Absent is imperial. */
  readonly units?: "metric";
};

/** The polar increments offered, as AutoCAD's list. */
export const POLAR_STEPS: readonly number[] = [90, 45, 30, 22.5, 15, 10, 5];
export const DEFAULT_POLAR_DEG = 15;

/** PolarSnap steps in real feet on a Page with a Drawing Scale, and in paper inches without one. */
export const POLAR_SNAP_FEET: readonly number[] = [0.5, 1, 2, 5, 10];
export const POLAR_SNAP_PAPER_IN: readonly number[] = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1];
export const POLAR_SNAP_LABELS = { feet: [`6"`, `1'`, `2'`, `5'`, `10'`], paper: [`1/16"`, `1/8"`, `1/4"`, `1/2"`, `1"`] } as const;
export const DEFAULT_POLAR_SNAP_STEP = 1;

/** A PolarSnap step in paper inches: real feet through the Drawing Scale, else paper inches. */
export function polarSnapStepIn(step: number, paperInPerWorldIn: number | null): number {
  const i = Number.isInteger(step) && step >= 0 && step < POLAR_SNAP_FEET.length ? step : DEFAULT_POLAR_SNAP_STEP;
  return paperInPerWorldIn && paperInPerWorldIn > 0 ? POLAR_SNAP_FEET[i]! * 12 * paperInPerWorldIn : POLAR_SNAP_PAPER_IN[i]!;
}

/** The tracking settings as the desk reads them. */
export type TrackingSettings = {
  objectTrack: boolean;
  polarTrack: boolean;
  polarDeg: number;
  ortho: boolean;
  polarRelative: boolean;
  polarSnap: boolean;
  polarSnapStep: number;
};

export function trackingSettings(settings: ToolSettings): TrackingSettings {
  return {
    polarRelative: settings.polarRelative === true,
    polarSnap: settings.polarSnap === true,
    polarSnapStep: validSnapStep(settings.polarSnapStep) ?? DEFAULT_POLAR_SNAP_STEP,
    objectTrack: settings.objectTrack !== false,
    // AutoCAD: Ortho and polar tracking are never on together.
    polarTrack: settings.polarTrack !== false && settings.ortho !== true,
    ortho: settings.ortho === true,
    polarDeg: settings.polarDeg ?? DEFAULT_POLAR_DEG,
  };
}

function validSnapStep(raw: unknown): number | null {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < POLAR_SNAP_FEET.length ? raw : null;
}

export const MAX_TOOL_SETS = 8;
export const MAX_PRESETS = 12;
export const MAX_SET_NAME = 32;

/** Three quick colors and Plot's own navy, Survey's quick style row. */
export const QUICK_COLORS: readonly { readonly value: string; readonly label: string }[] = [
  { value: "#16324f", label: "Navy" },
  { value: "#000000", label: "Black" },
  { value: "#d32f2f", label: "Red" },
  { value: "#1e6fd9", label: "Blue" },
];

/**
 * The colors one click away for a tool that draws in one color, as Survey's
 * (quickStylePresets.js): three, and highlighter colors for the Highlighter.
 */
export function quickColorsFor(tool: string): readonly { readonly value: string; readonly label: string }[] | null {
  if (tool === "highlighter") return [{ value: "#ffff00", label: "Yellow" }, { value: "#22c55e", label: "Green" }, { value: "#f472b6", label: "Pink" }];
  if (["pen", "freehand", "line", "arrow", "polyline", "arc", "spline"].includes(tool)) return [{ value: "#ff0000", label: "Red" }, { value: "#0000ff", label: "Blue" }, { value: "#000000", label: "Black" }];
  return null;
}

const DEFAULT_SET_ID = "tool-set-default";

export function defaultToolSettings(): ToolSettings {
  return { version: 1, paint: {}, toolSets: [{ id: DEFAULT_SET_ID, name: "My tools", presets: [] }], activeSetId: DEFAULT_SET_ID };
}

export function defaultPaint(): ToolPaint {
  return { stroke: defaultStroke() };
}

/**
 * His tools cross jobs, so a kept thickness is a printed one ("2 pt" stays 2 pt on any
 * paper). These two turn it into the open job's own inches and back.
 */
function withWeight(paint: ToolPaint, to: (inches: number) => number): ToolPaint {
  const weightIn = Math.min(MAX_WEIGHT_IN, Math.max(MIN_WEIGHT_IN, to(paint.stroke.weightIn)));
  const bumpIn = paint.stroke.bumpIn;
  return { ...paint, stroke: { ...paint.stroke, weightIn, ...(bumpIn === undefined ? {} : { bumpIn: to(bumpIn) }) } };
}

export function printedPaint(paint: ToolPaint): ToolPaint {
  return withWeight(paint, asPrinted);
}

/** The paint the tool drew with last, or Plot's default, in the open job's inches. */
export function paintForTool(settings: ToolSettings, tool: string): ToolPaint {
  const kept = isPaintTool(tool) ? keptPaint(settings, tool) : null;
  return kept ? withWeight(kept, onThisPaper) : defaultPaint();
}

/** The Fill and cloud border a new closed shape gets: the ones that tool last used. None adds nothing. */
export function nextFill(settings: ToolSettings, tool: "polygon" | "rectangle" | "circle" | "cloud"): { fillStyle?: FillStyle; border?: "cloud" } {
  const { fill, border } = paintForTool(settings, tool);
  return { ...(fill && fill.kind !== "none" ? { fillStyle: fill } : {}), ...(border && tool !== "cloud" ? { border } : {}) };
}

function keptPaint(settings: ToolSettings, tool: PaintTool): ToolPaint | null {
  const saved = settings.paint[tool];
  if (saved) return saved;
  // Survey's text box: black words in a thin black frame.
  if (tool === "text") return { stroke: defaultStroke({ color: "#000000", weightIn: 1 / 72 }) };
  // Arc and Spline are Plot's own: they start as the Line does.
  const key = tool === "rectangle" ? "rect" : tool === "circle" ? "ellipse" : tool === "arc" || tool === "spline" ? "line" : tool;
  if (!Object.hasOwn(annotationTools, key)) return null;
  const style = annotationTools[key as keyof typeof annotationTools];
  return { stroke: defaultStroke({ color: style.strokeColor, weightIn: style.strokeWidth / 72, opacity: style.strokeOpacity / 100 }) };
}

export function withToolPaint(settings: ToolSettings, tool: PaintTool, paint: ToolPaint): ToolSettings {
  return { ...settings, paint: { ...settings.paint, [tool]: cleanPaint(printedPaint(paint)) } };
}

export function activeToolSet(settings: ToolSettings): ToolSet {
  return settings.toolSets.find((set) => set.id === settings.activeSetId) ?? settings.toolSets[0]!;
}

const HEX = /^#[0-9a-f]{6}$/i;

/** The tool's arrowhead or pen type, when it is not the one it starts with. */
const ownHead = (head: unknown): Pick<ToolPaint, "head"> => (isCalloutHead(head) && head !== "solid" ? { head } : {});
const ownPen = (pen: unknown): Pick<ToolPaint, "pen"> => (isPenType(pen) && pen !== "basic" && OFFERED_PEN_TYPES.some((type) => type.value === pen) ? { pen } : {});

function cleanPaint(paint: ToolPaint): ToolPaint {
  const stroke = defaultStroke(paint.stroke);
  const color = HEX.test(stroke.color) ? stroke.color.toLowerCase() : defaultStroke().color;
  const background = parseTextBackground(paint.background);
  const fill = parseFillStyle(paint.fill);
  const sizePt = parseTextSize(paint.sizePt);
  const ends = parseLineEnds(paint.ends);
  return { stroke: { ...stroke, color }, ...(background ? { background } : {}), ...(fill && fill.kind !== "none" ? { fill } : {}), ...(paint.border === "cloud" ? { border: "cloud" as const } : {}), ...(sizePt !== null ? { sizePt } : {}), ...(ends ? { ends } : {}), ...(paint.bold === true ? { bold: true as const } : {}), ...(paint.align === "center" || paint.align === "right" ? { align: paint.align } : {}), ...(isTextRow(paint.valign) ? { valign: paint.valign } : {}), ...parseWordMarks(paint), ...ownHead(paint.head), ...ownPen(paint.pen), ...(paint.curve === true ? { curve: true as const } : {}) };
}

/** A bad paint record is dropped, never thrown on: old or hand-edited files still load. */
export function parsePaint(raw: unknown): ToolPaint | null {
  if (!isRecord(raw) || !isRecord(raw.stroke)) return null;
  try {
    return cleanPaint({ stroke: raw.stroke as StrokeStyle, background: raw.background as TextBackground, fill: raw.fill as FillStyle, border: raw.border as "cloud", sizePt: raw.sizePt as number, ends: raw.ends as LineEnds, bold: raw.bold as true, align: raw.align as "center", valign: raw.valign as "top", italic: raw.italic as true, underline: raw.underline as true, strike: raw.strike as true, ink: raw.ink as string, head: raw.head as "none", pen: raw.pen as "pro", curve: raw.curve as true });
  } catch {
    return null;
  }
}

function parsePreset(raw: unknown): ToolPreset | null {
  if (!isRecord(raw) || typeof raw.tool !== "string" || !isPaintTool(raw.tool)) return null;
  const paint = parsePaint(raw.paint);
  if (!paint) return null;
  const id = typeof raw.id === "string" && raw.id ? raw.id : newId("preset");
  const label = typeof raw.label === "string" && raw.label.trim() ? raw.label.trim().slice(0, MAX_SET_NAME) : raw.tool;
  return { id, tool: raw.tool, label, paint };
}

function parseSet(raw: unknown): ToolSet | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id) return null;
  const presets = Array.isArray(raw.presets) ? raw.presets.map(parsePreset).filter((p): p is ToolPreset => p !== null).slice(0, MAX_PRESETS) : [];
  return { id: raw.id, name: cleanName(raw.name) ?? "Tool set", presets };
}

/** The row a new box's words start in. A new Callout starts in the middle, as Survey's; one saved with no row stays at the top. */
export function newTextRow(tool: "text" | "callout", paint: Pick<ToolPaint, "valign">): TextRow | undefined {
  return paint.valign ?? (tool === "callout" ? "middle" : undefined);
}

export function parseToolSettings(raw: unknown): ToolSettings {
  const base = defaultToolSettings();
  if (!isRecord(raw)) return base;
  const paint: Partial<Record<PaintTool, ToolPaint>> = {};
  if (isRecord(raw.paint)) {
    for (const tool of PAINT_TOOLS) {
      const one = parsePaint(raw.paint[tool]);
      if (one) paint[tool] = one;
    }
  }
  const seen = new Set<string>();
  const sets = (Array.isArray(raw.toolSets) ? raw.toolSets : [])
    .map(parseSet)
    .filter((set): set is ToolSet => set !== null && !seen.has(set.id) && Boolean(seen.add(set.id)))
    .slice(0, MAX_TOOL_SETS);
  const toolSets = sets.length > 0 ? sets : base.toolSets;
  const activeSetId = toolSets.some((set) => set.id === raw.activeSetId) ? (raw.activeSetId as string) : toolSets[0]!.id;
  const kindsOff = Array.isArray(raw.snapKindsOff) ? raw.snapKindsOff.filter((kind): kind is string => typeof kind === "string").slice(0, 16) : [];
  return {
    version: 1,
    paint,
    toolSets,
    activeSetId,
    ...(raw.polarLock === true ? { polarLock: true } : {}),
    ...(raw.snapOff === true ? { snapOff: true } : {}),
    ...(raw.objectTrack === false ? { objectTrack: false as const } : {}),
    ...(raw.polarTrack === false ? { polarTrack: false as const } : {}),
    ...(raw.ortho === true ? { ortho: true as const } : {}),
    ...(raw.polarRelative === true ? { polarRelative: true as const } : {}),
    ...(raw.polarSnap === true ? { polarSnap: true as const } : {}),
    ...(validSnapStep(raw.polarSnapStep) !== null && raw.polarSnapStep !== DEFAULT_POLAR_SNAP_STEP ? { polarSnapStep: raw.polarSnapStep as number } : {}),
    ...(kindsOff.length > 0 ? { snapKindsOff: kindsOff } : {}),
    ...(typeof raw.polarDeg === "number" && POLAR_STEPS.includes(raw.polarDeg) && raw.polarDeg !== DEFAULT_POLAR_DEG ? { polarDeg: raw.polarDeg } : {}),
    ...(typeof raw.shiftStepDeg === "number" && raw.shiftStepDeg !== SHIFT_STEP_DEG && SHIFT_STEP_CHOICES.includes(raw.shiftStepDeg) ? { shiftStepDeg: raw.shiftStepDeg } : {}),
    ...(raw.holdToShapeOff === true ? { holdToShapeOff: true as const } : {}),
    ...(raw.units === "metric" ? { units: "metric" as const } : {}),
  };
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.replace(/\s+/g, " ").trim().slice(0, MAX_SET_NAME);
  return name || null;
}

export function newId(prefix: string): string {
  const uuid = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${uuid}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
