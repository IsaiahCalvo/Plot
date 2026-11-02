import type { Point } from "../document/geom.ts";
import { setSnapOverride, snapOverride, type SnapHit, type SnapOverride } from "../document/snap.ts";
import { editSession } from "./edit-state.ts";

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
  mid = { first: null };
  tell("First point of mid");
}

/** The first point of mid, while M2P waits for its second. */
export function midFirst(): Point | null {
  return mid?.first ?? null;
}

export function midActive(): boolean {
  return mid !== null;
}

/**
 * A point clicked at the prompt, through M2P when it is armed: null while M2P takes its first point,
 * then the midpoint of the two. Without M2P the point passes through.
 */
export function throughMid(point: Point): Point | null {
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

/** The command ended or Escape: M2P and any single snap are dropped. */
export function dropPointModifiers(): void {
  mid = null;
  setSnapOverride(null);
}
