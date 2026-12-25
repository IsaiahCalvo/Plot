import type { Point } from "../document/geom.ts";
import type { PickItem } from "../document/model.ts";
import { pickAll, pickByFence, pickByPolygon } from "../document/select-fence.ts";
import { uniquePicks } from "../document/select.ts";
import { PX_PER_IN } from "./camera.ts";
import { pickDash } from "./marquee-flip.ts";
import { px } from "./canvas-feedback.ts";
import { currentItems, editDesk, repaint, say, setPicks } from "./edit-command.ts";
import { editSession, type EditSession } from "./edit-state.ts";

/**
 * AutoCAD's options at "Select objects" (Autodesk Help, "SELECT (Command)"), typed then Enter or
 * Space: F (Fence), WP (WPolygon), CP (CPolygon), ALL. P (Previous) stays a single key
 * (select-previous.ts). What each catches is added to the pick, as AutoCAD's Add method does.
 */

export type Lasso = { kind: "fence" | "wp" | "cp"; points: Point[] };

const OPTIONS = ["f", "wp", "cp", "all"] as const;

export const NAME: Readonly<Record<Lasso["kind"], string>> = { fence: "Fence", wp: "Window polygon", cp: "Crossing polygon" };

/** A typed letter while a command asks for objects. True when it was one of ours. */
export function selectOptionKey(key: string): boolean {
  const s = editSession();
  if (!s || !s.picking || s.lasso) return false;
  if (key === "Backspace" && s.opt) {
    s.opt = s.opt.slice(0, -1) || undefined;
    repaint();
    return true;
  }
  if (!/^[a-z]$/i.test(key)) return false;
  const next = `${s.opt ?? ""}${key.toLowerCase()}`;
  if (!OPTIONS.some((o) => o.startsWith(next))) return false;
  s.opt = next;
  repaint();
  return true;
}

function add(hits: readonly PickItem[], word: string): void {
  const before = currentItems();
  const items = uniquePicks([...before, ...hits]);
  setPicks(items);
  say(hits.length ? `${word}: ${hits.length} found` : `${word}: nothing found`);
  repaint();
}

/** Enter or Space: run the typed option, or finish the fence or polygon. True when handled. */
export function selectOptionEnter(): boolean {
  const s = editSession();
  const d = editDesk();
  if (!s || !d || !s.picking) return false;
  const base = { sheet: d.sheet, devices: d.document.devices, groups: d.document.groups };
  if (s.lasso) {
    const { kind, points } = s.lasso;
    s.lasso = undefined;
    s.cursor = null;
    if (points.length < (kind === "fence" ? 2 : 3)) {
      say(kind === "fence" ? "A fence needs two points" : "A polygon needs three corners");
      repaint();
      return true;
    }
    add(kind === "fence" ? pickByFence({ ...base, points }) : pickByPolygon({ ...base, points, mode: kind === "wp" ? "window" : "crossing" }), NAME[kind]);
    return true;
  }
  if (!s.opt) return false;
  const opt = s.opt;
  s.opt = undefined;
  if (opt === "all") add(pickAll(base), "All");
  else if (opt === "f" || opt === "wp" || opt === "cp") {
    s.lasso = { kind: opt === "f" ? "fence" : opt, points: [] };
    repaint();
  } else {
    say(`${opt.toUpperCase()} is not an option here`, "error");
    repaint();
  }
  return true;
}

/** Esc leaves the fence or polygon, or the typed letters, and keeps asking for objects. */
export function selectOptionEscape(): boolean {
  const s = editSession();
  if (!s || !s.picking || (!s.lasso && !s.opt)) return false;
  s.lasso = undefined;
  s.opt = undefined;
  s.cursor = null;
  repaint();
  return true;
}

export function lassoClick(point: Point): boolean {
  const s = editSession();
  if (!s?.picking || !s.lasso) return false;
  s.lasso.points.push(point);
  s.cursor = point;
  repaint();
  return true;
}

/** The fence as a dashed line, a polygon closed to the pointer: window solid, crossing dashed, as the pick box. */
export function lassoSvg(s: EditSession, zoom: number): string {
  if (!s.lasso) return "";
  const pts = [...s.lasso.points, ...(s.cursor ? [s.cursor] : [])];
  if (pts.length < 2) return "";
  const d = pts.map((p) => `${p.xIn * PX_PER_IN},${p.yIn * PX_PER_IN}`).join(" ");
  // Survey's lasso: a window is solid blue, a crossing dashed green, a fence dashed amber.
  const look = s.lasso.kind === "wp" ? "is-window" : s.lasso.kind === "fence" ? "is-fence" : "is-crossing";
  const dash = s.lasso.kind === "wp" ? "" : `stroke-dasharray="${s.lasso.kind === "fence" ? `${px(3, zoom)} ${px(4, zoom)}` : pickDash("crossing", zoom)}"`;
  const tag = s.lasso.kind === "fence" ? "polyline" : "polygon";
  return `<${tag} class="edit-marquee pick-rect ${look}" data-select-lasso="${s.lasso.kind}" stroke-width="${px(1, zoom)}" ${dash} points="${d}" />`;
}
