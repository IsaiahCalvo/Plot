import type { Point } from "../document/geom.ts";
import type { PickItem } from "../document/model.ts";
import { ARGS, argsFor, editPromptText, MODES, type ArgKey, type EditTool } from "./edit-spec.ts";
import { clearTracking } from "./tracking-ui.ts";

/**
 * The one running edit command. It lives across repaints: `main.ts` rebuilds
 * the desk after every write, and the command has to remember its points,
 * its typed values and which pill is active.
 */
export type EditSession = {
  tool: EditTool;
  sheetId: string;
  /** Waiting for a pick (command first, then select). */
  picking: boolean;
  points: Point[];
  /** Shape ids clicked so far (Offset's line, Fillet's first line). */
  shapes: string[];
  /** Where each of those was clicked: Fillet and Chamfer keep the clicked part of each Line. */
  clicks?: Point[];
  cursor: Point | null;
  /** The pointer before snapping: a typed distance takes its direction from it. */
  aim?: Point | null;
  values: Partial<Record<ArgKey, string>>;
  active: ArgKey | null;
  /** Pills he has typed in this run. The first key in any other replaces the remembered value, as in Rayon. */
  typed?: ArgKey[];
  /** Copy repeats from one base point, as AutoCAD's COPY does: how many copies this run made. */
  copies?: number;
  /** Stretch: the last crossing he dragged, on the plan (four corners, turned with the view). */
  window?: Point[];
  /** Stretch: what he clicked on its own, which moves whole (AutoCAD: "selected individually"). */
  whole?: PickItem[];
  /** "Select objects": letters typed toward an option (F, WP, CP, ALL), until Enter (select-options.ts). */
  opt?: string;
  /** "Select objects": a Fence, WPolygon or CPolygon being clicked (select-options.ts). */
  lasso?: { kind: "fence" | "wp" | "cp"; points: Point[] };
  /** Break with two points: F was pressed, so the next click is a new first point (AutoCAD's First point option). */
  refirst?: boolean;
  /** AutoCAD's grip modes: this command came from a grip, so Space goes on to the next mode. */
  grip?: boolean;
  /** The grip's button is still held from the drag: letting go places it, as the drag would have. */
  gripHeld?: { x: number; y: number } | null;
  /**
   * AutoCAD's grip copies ("Enter c (Copy) or press and hold the Ctrl key"): each click leaves a
   * copy and the originals stay, until Enter, Space or Esc.
   */
  gripCopy?: boolean;
  /** Ctrl was down on the click being placed. */
  ctrl?: boolean;
  /** The first copy's offset (Move, Stretch) or angle (Rotate): Ctrl snaps the next ones to it (offset and rotation snap). */
  gripStep?: { dx: number; dy: number } | { deg: number };
  /** Path array: the path he clicked, and whether the tags start from its far end. */
  path?: { kind: "shape" | "pathway"; id: string; reverse: boolean };
  /** The grip menu's Base Point: the next click is the new base point, not a placement. */
  gripRebase?: boolean;
};

/** AutoCAD's grip mode order: "Press Enter or Spacebar to cycle to the move, rotate, scale, or mirror grip modes". */
export const GRIP_MODES = ["stretch", "move", "rotate", "scale", "mirror"] as const;
export type GripMode = (typeof GRIP_MODES)[number];

let session: EditSession | null = null;

/** Typed values and modes he used last, per tool, so Space repeats them. */
const remembered: Partial<Record<EditTool, Partial<Record<ArgKey, string>>>> = {};
const modes: Record<string, string> = { mirror: "copy", array: "increment", polar: "rotate", break: "gap", divide: "count", alignscale: "no", corners: "corner", lengthen: "delta", patharray: "count", pathends: "half" };

export function editSession(): EditSession | null {
  return session;
}

export function startEdit(tool: EditTool, sheetId: string, picking: boolean): EditSession {
  clearTracking();
  session = { tool, sheetId, picking, points: [], shapes: [], cursor: null, values: { ...(remembered[tool] ?? {}) }, active: null };
  session.active = argsFor(tool, 0, modes)[0] ?? null;
  return session;
}

let endHook: (() => void) | null = null;

/** What else goes when a command ends: edit-command.ts empties its overlay. */
export function onEditEnd(fn: () => void): void {
  endHook = fn;
}

export function endEdit(): void {
  clearTracking();
  endHook?.();
  if (session) {
    remembered[session.tool] = { ...session.values };
  }
  session = null;
}

/** True when Enter or Done with nothing new typed should end a repeating Copy / grip Copy. */
export function endsRepeatingCopy(s: Pick<EditSession, "tool" | "gripCopy" | "copies" | "typed">): boolean {
  return (s.tool === "copy" || s.gripCopy === true) && (s.copies ?? 0) > 0 && (s.typed ?? []).length === 0;
}

export function modeOf(key: string): string {
  return modes[key] ?? "";
}

export function setMode(key: string, value: string): void {
  modes[key] = value;
}

export function flipMode(tool: EditTool): void {
  const group = MODES[tool];
  if (!group) return;
  const at = group.items.findIndex(([value]) => value === modes[group.key]);
  modes[group.key] = group.items[(at + 1) % group.items.length]![0];
}

export function currentArgs(): ArgKey[] {
  return session ? argsFor(session.tool, session.picking ? -1 : session.points.length, modes) : [];
}

/** The typed value, or the pill's fallback when he typed nothing. NaN when it does not read. */
export function numberArg(key: ArgKey): number {
  const raw = (session?.values[key] ?? "").trim();
  return Number(raw === "" ? ARGS[key].fallback : raw);
}

export function rawArg(key: ArgKey): string {
  return (session?.values[key] ?? "").trim();
}

export function setArg(key: ArgKey, value: string): void {
  if (session) {
    session.values[key] = value;
    session.active = key;
  }
}

/** "Select objects" while a Fence or polygon is clicked, or an option is being typed (select-options.ts). */
function selectOptionPrompt(s: EditSession): string | null {
  if (s.lasso) {
    const n = s.lasso.points.length;
    if (s.lasso.kind === "fence") return n < 1 ? "Fence · click the first point" : "Fence · click the next point, Enter picks what it crosses";
    const name = s.lasso.kind === "wp" ? "Window polygon" : "Crossing polygon";
    const what = s.lasso.kind === "wp" ? "fully inside" : "inside or crossing";
    return n < 1 ? `${name} · click the first corner` : `${name} · click the next corner, Enter picks what is ${what}`;
  }
  if (s.opt) return `Select objects: ${s.opt.toUpperCase()} · Enter to use it`;
  return null;
}

export function promptNow(picked: number): string {
  if (!session) return "";
  const option = session.picking ? selectOptionPrompt(session) : null;
  if (option) return option;
  if ((session.tool === "fillet" || session.tool === "chamfer") && modes.corners === "polyline") {
    return session.tool === "fillet" ? "Pick a Polyline to round all its corners" : "Pick a Polyline to cut all its corners";
  }
  if (session.tool === "copy" && (session.copies ?? 0) > 0 && session.points.length > 0) return "Pick the next copy's end point, or press Enter to finish";
  if (session.grip) {
    const at = GRIP_MODES.indexOf(session.tool as GripMode);
    const next = GRIP_MODES[(at + 1) % GRIP_MODES.length]!;
    const name = (mode: string): string => mode[0]!.toUpperCase() + mode.slice(1);
    if (session.gripRebase) return "Click the new base point";
    if (session.gripCopy) return `${name(session.tool)} copy · click for each copy${session.gripStep ? ", Ctrl keeps the spacing" : ""}, Enter to finish`;
    return `${name(session.tool)} · click to place, Space for ${name(next)}, C or Ctrl to copy`;
  }
  if (session.tool === "break" && session.refirst) return "Click the first break point";
  const grid = session.tool === "array" ? { mode: modes.array, rows: numberArg("rows") } : { mode: modes.break };
  return editPromptText(session.tool, { picking: session.picking, step: session.points.length || session.shapes.length || (session.path ? 1 : 0), picked, ...grid });
}
