import type { Point } from "../document/geom.ts";
import { setSnapOverride, snapOverride, type SnapHit, type SnapOverride } from "../document/snap.ts";
import { editSession } from "./edit-state.ts";
import { addTempTrackPoint } from "./tracking-ui.ts";

/**
 * AutoCAD's single object snaps (Autodesk Help, "Object Snaps (Command Modifier)" and "About Using
 * Object Snaps"): at a prompt for a point, type the snap's name or pick it from the Object Snap menu
 * (Shift+right-click). It "applies only to the next point you specify". Typed at no point prompt,
 * AutoCAD answers with an error; Plot says the same in words.
 */
export const SNAP_OVERRIDES: readonly { readonly kind: SnapOverride; readonly alias: string; readonly label: string }[] = [
  { kind: "endpoint", alias: "END", label: "Endpoint" },
  { kind: "midpoint", alias: "MID", label: "Midpoint" },
  { kind: "intersection", alias: "INT", label: "Intersection" },
  { kind: "center", alias: "CEN", label: "Center" },
  { kind: "gcenter", alias: "GCE", label: "Geometric center" },
  { kind: "quadrant", alias: "QUA", label: "Quadrant" },
  { kind: "tangent", alias: "TAN", label: "Tangent" },
  { kind: "perpendicular", alias: "PER", label: "Perpendicular" },
  { kind: "nearest", alias: "NEA", label: "Nearest" },
  { kind: "none", alias: "NON", label: "None" },
];

/** AutoCAD's typed name for Temporary track point. */
export const TEMP_TRACK = { alias: "TT", label: "Temporary track point" } as const;

/** AutoCAD's typed name for From. */
export const FROM_POINT = { alias: "FROM", label: "From" } as const;

/** AutoCAD's typed names for Mid Between 2 Points. */
export const MID_BETWEEN = { alias: "M2P", alt: "MTP", label: "Mid Between 2 Points" } as const;

const labelOf = (kind: SnapOverride): string => SNAP_OVERRIDES.find((o) => o.kind === kind)?.label ?? kind;

/** A command is asking for a point: a draw tool, or an edit command past its pick. */
export function pointPromptActive(): boolean {
  const edit = editSession();
  if (edit) return !edit.picking;
  if (typeof document === "undefined") return false;
  const tool = document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool ?? "select";
  return tool !== "select" && tool !== "hand";
}

let tell: (text: string) => void = () => {};

/** Where the words go (the edit and draw prompts' hint line). */
export function setOverrideTeller(fn: (text: string) => void): void {
  tell = fn;
}

/** Arm a single snap for the next point, or say why not. */
export function armSnapOverride(kind: SnapOverride): void {
  if (!pointPromptActive()) {
    tell("Object snaps work only while a command asks for a point");
    return;
  }
  setSnapOverride(kind);
  tell(kind === "none" ? "No snap for the next point" : `${labelOf(kind)} for the next point`);
}

/** The point was placed, or the command ended: the single snap is spent. */
export function spendSnapOverride(): void {
  setSnapOverride(null);
}

/**
 * Whether the single snap refuses this point: it names a kind and nothing of that kind was in reach.
 * Autodesk does not say what happens then; Plot keeps the point unplaced and the snap armed, so a
 * miss never lands an unsnapped corner.
 */
export function overrideRefuses(hit: SnapHit | null): boolean {
  const kind = snapOverride();
  if (!kind || kind === "none" || hit?.kind === kind) return false;
  tell(`No ${labelOf(kind)} here`);
  return true;
}

/**
 * MTP / M2P (Autodesk Help, "MTP (Command Modifier)"): at any prompt for a point, it "locates the
 * midpoint between two points", asking "First point of mid:" then "Second point of mid:". It works
 * with running object snaps or a single snap on each of its two points.
 */
let mid: { first: Point | null } | null = null;

export function armMidBetween(): void {
  if (!pointPromptActive()) {
    tell("Object snaps work only while a command asks for a point");
    return;
  }
  filter = null;
  mid = { first: null };
  tell("First point of mid");
}

/**
 * Coordinate filters (Autodesk Help, "About Combining Coordinate Values (Coordinate Filters)"): at a
 * point prompt, ".x" asks "of" for the point whose X is taken, then "(need YZ)" for the rest; ".y"
 * the other way. "Coordinate filters work only when the program prompts you for a point." Plot draws
 * in 2D, so only .X and .Y: the second prompt reads "need Y" (or X).
 */
export const POINT_FILTERS = [
  { axis: "x", alias: ".X", label: "Point filter .X" },
  { axis: "y", alias: ".Y", label: "Point filter .Y" },
] as const;

type Axis = (typeof POINT_FILTERS)[number]["axis"];
let filter: { axis: Axis; first: Point | null } | null = null;

export function armPointFilter(axis: Axis): void {
  if (!pointPromptActive()) {
    tell("Point filters work only while a command asks for a point");
    return;
  }
  mid = null;
  filter = { axis, first: null };
  tell(`.${axis.toUpperCase()} of: click the point to take ${axis.toUpperCase()} from`);
}

/** A point filter typed in a value field (".x" or ".y"): armed, and true; else false. */
export function typedPointFilter(text: string): boolean {
  const m = /^\s*\.([xy])\s*$/i.exec(text);
  if (!m) return false;
  armPointFilter(m[1]!.toLowerCase() as Axis);
  return true;
}

/** The first point of mid, or of a point filter, while it waits for its second. */
export function midFirst(): Point | null {
  return mid?.first ?? filter?.first ?? null;
}

/** M2P or a point filter takes this click and places nothing until its second. */
export function midActive(): boolean {
  return mid !== null || filter !== null;
}

/**
 * A point clicked at the prompt, through M2P when it is armed: null while M2P takes its first point,
 * then the midpoint of the two. Without M2P the point passes through.
 */
export function throughMid(point: Point): Point | null {
  if (filter) {
    if (!filter.first) {
      filter.first = point;
      tell(`(need ${filter.axis === "x" ? "Y" : "X"}): click the point to take it from`);
      return null;
    }
    const a = filter.first;
    const axis = filter.axis;
    filter = null;
    return axis === "x" ? { xIn: a.xIn, yIn: point.yIn } : { xIn: point.xIn, yIn: a.yIn };
  }
  if (!mid) return point;
  if (!mid.first) {
    mid.first = point;
    tell("Second point of mid");
    return null;
  }
  const a = mid.first;
  mid = null;
  return { xIn: (a.xIn + point.xIn) / 2, yIn: (a.yIn + point.yIn) / 2 };
}

/**
 * FROM (Autodesk Help, "FROM (Command Modifier)"): at a prompt for a point it "locates a point at an
 * offset from a temporary reference point": "Base point:", then "<Offset>:", a relative coordinate or
 * direct distance. "Entering an absolute coordinate, by keyboard or pointing device, cancels FROM."
 */
let from: { base: Point | null } | null = null;

export function armFrom(): void {
  if (!pointPromptActive()) {
    tell("Object snaps work only while a command asks for a point");
    return;
  }
  const edit = editSession();
  // An edit command takes typed values only for its second point.
  if (edit && edit.points.length === 0) {
    tell("In this command, FROM works for the second point");
    return;
  }
  from = { base: null };
  tell("Base point");
}

/**
 * TT (Autodesk Help, "About Tracking Points Automatically Using Object Snaps"): at a point prompt,
 * "enter tt, and then specify a temporary point. A small + appears at the point", and tracking
 * guides run from it as the cursor moves. "To remove the point, move the cursor back over the +."
 */
let tempTrack = false;

export function armTempTrack(): void {
  if (!pointPromptActive()) {
    tell("Object snaps work only while a command asks for a point");
    return;
  }
  tempTrack = true;
  tell("Temporary track point");
}

/** TT is armed and waits for its point. */
export function tempTrackWaiting(): boolean {
  return tempTrack;
}

/** FROM is armed and its base point not yet clicked. */
export function fromWaiting(): boolean {
  return from !== null && from.base === null;
}

/** A click now places nothing: it is TT's point or FROM's base. */
export function clickTaken(): boolean {
  return tempTrack || fromWaiting();
}

/** FROM's base point, once clicked, while it waits for the offset. */
export function fromBase(): Point | null {
  return from?.base ?? null;
}

/** FROM's base, spent by the typed offset it measured from. */
export function takeFromBase(): Point | null {
  const base = from?.base ?? null;
  if (base) from = null;
  return base;
}

/**
 * A clicked point: TT's point or FROM's base while either waits for one (null, taken), else the
 * click cancels FROM.
 */
export function throughFrom(point: Point): Point | null {
  if (tempTrack) {
    tempTrack = false;
    addTempTrackPoint(point);
    tell("Tracking from the temporary point");
    return null;
  }
  if (!from) return point;
  if (!from.base) {
    from.base = point;
    tell("Offset: type @x,y or distance<angle");
    return null;
  }
  from = null;
  return point;
}

/** The command ended or Escape: TT, FROM, M2P and any single snap are dropped. */
export function dropPointModifiers(): void {
  tempTrack = false;
  filter = null;
  from = null;
  mid = null;
  setSnapOverride(null);
}
