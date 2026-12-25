import type { EditVerb } from "../document/edit-verbs.ts";
import { dropPointModifiers, setOverrideTeller } from "./snap-override.ts";
import { picksOn } from "../document/edit-shared.ts";
import { type Point } from "../document/geom.ts";
import type { PlotAction, PlotDocument, PickItem } from "../document/model.ts";
import { pageScaleOf } from "../document/scale.ts";
import type { Sheet } from "../document/sheet.ts";
import { snapOverride, snapPoint, type SnapHit } from "../document/snap.ts";
import { crossSvg, parseTypedLength, px, snapGlyphSvg } from "./canvas-feedback.ts";
import { PX_PER_IN } from "./camera.ts";
import { noteSnap, orthoNow, trackingSvg, trackPoint } from "./tracking-ui.ts";
import { onAxis, segmentAxis } from "./draw-ui.ts";
import { promptHtml } from "../shell/command-bar.ts";
import { armTool, selectItems, statusFacts } from "../shell/contracts.ts";
import { repaintEditBar } from "./edit-bar.ts";
import { planFor, targetPoint } from "./edit-commit.ts";
import { bandSvg, editOverlay, ghostSvg, guideSvg, paintEditOverlay, shapePath } from "./edit-preview.ts";
import { gapCut } from "../document/edit-divide.ts";
import { offsetPreview } from "../document/edit-offset.ts";
import { paintPathArray } from "./path-array-ui.ts";
import { lassoSvg } from "./select-options.ts";
import { pickBoxClass } from "./marquee-flip.ts";
import { translation, twoPointMatch, type Placement } from "../document/edit-transform.ts";
import { canExplode } from "../document/edit-path.ts";
import { anyLocked, editableItems, offsetPreset } from "./edit-pick.ts";
import { editHost, isEditTool, PICK_TOOLS, type EditTool } from "./edit-spec.ts";
import { editSession, endEdit, GRIP_MODES, modeOf, onEditEnd, promptNow, rawArg, startEdit, type EditSession, type GripMode } from "./edit-state.ts";
import { deskDocument, deskSheet } from "./object-view.ts";

/**
 * The edit command flow, Rayon's way (live study section 7): select then
 * command, or command then select; a prompt with bold nouns; typed values in
 * the argument pills; Enter or Done commits, Esc throws it away; the result is
 * left selected and the desk goes back to Select. Space brings the command
 * back with its last values.
 */

export type EditDesk = {
  root: HTMLElement;
  desk: HTMLElement;
  viewport: HTMLElement;
  sheet: Sheet;
  document: PlotDocument;
  zoom: () => number;
  pointFromEvent: (event: PointerEvent) => Point;
};

let desk: EditDesk | null = null;

export function editDesk(): EditDesk | null {
  return desk;
}

export function scaleOf(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
}

export function currentItems(): PickItem[] {
  return desk ? editableItems(desk.document, desk.sheet) : [];
}

export function say(text: string, tone?: "error"): void {
  editHost.peek()?.say(text, tone);
  const hint = desk?.root.querySelector(".desk-hint");
  if (hint) hint.textContent = text;
}

export function repaint(): void {
  if (!desk) return;
  repaintEditBar(desk.root, currentItems().length, scaleOf(desk.sheet) !== null, promptHtml);
  paintPreview();
}

/** The snap the pointer is on, marked the way a drawing tool marks it. */
let editSnap: SnapHit | null = null;

/**
 * Snapped like a drawn point, then object snap and polar tracking (F11, F10)
 * from the base point, and Ortho (F8, Shift flips it) holds square from the base.
 */
export function snapped(raw: Point, shift: boolean): Point {
  const s = editSession();
  if (!desk || !s) return raw;
  const from = s.points[s.points.length - 1] ?? null;
  const snapOn = statusFacts.get().snapOn;
  // Nothing hidden by Show only these (object-view.ts) takes a snap.
  const sheet = deskSheet(desk.sheet);
  const devices = deskDocument(desk.document, sheet.id).devices;
  const hit = snapOn || snapOverride() ? snapPoint({ cursor: raw, sheet, devices, from, zoom: desk.zoom(), deviceSnap: "last" }) : null;
  noteSnap(hit, snapOn, { cursor: raw, sheet, devices, zoom: desk.zoom(), base: from, deviceSnap: "last" });
  editSnap = hit;
  if (hit) return hit.point;
  // Ortho (F8, Shift flips it): square from the base point, as AutoCAD's MOVE and COPY under ORTHOMODE.
  const axis = from && orthoNow(shift) ? segmentAxis(from, raw, true) : null;
  const held = axis ? onAxis(axis, raw) : null;
  if (held) return held;
  const guided = trackPoint({ cursor: raw, sheet, devices, zoom: desk.zoom(), base: from, axis, deviceSnap: "last", snapOn });
  return guided?.point ?? held ?? raw;
}

// A finished command's bands, ghosts and pills went on showing over the plan until the next edit
// painted the overlay (Move and Align both left theirs): empty it as the command ends.
/** The snap the last snapped point took, if any: a single snap (snap-override.ts) checks it. */
export function lastEditSnap(): SnapHit | null {
  return editSnap;
}

setOverrideTeller((text) => say(text));

onEditEnd(() => {
  dropPointModifiers();
  // The last snap goes with its command: the next command painted it again at the old corner
  // before the pointer moved (D#14: Move's endpoint mark stayed up into Rotate).
  editSnap = null;
  const own = desk?.desk.querySelector<SVGSVGElement>("[data-edit-overlay]");
  if (own) own.innerHTML = "";
});

export function paintPreview(): void {
  const s = editSession();
  if (!desk || !s) return;
  const overlay = editOverlay(desk.desk, desk.sheet);
  const zoom = desk.zoom();
  const base = s.points[0];
  const glyph = editSnap && !s.picking ? crossSvg(editSnap.point, zoom, 15) + snapGlyphSvg(editSnap, zoom) : "";
  const tracking = s.picking ? "" : glyph + trackingSvg(zoom, scaleOf(desk.sheet));
  if (s.tool === "break" && s.shapes[0] && s.clicks?.[0]) {
    // Two-point Break: the first point, and the piece that would go, as AutoCAD shows nothing but Plot can.
    const shape = desk.sheet.shapes.find((one) => one.id === s.shapes[0]);
    const cut = shape && s.cursor && !s.refirst ? gapCut(shape, s.clicks[0], s.cursor) : null;
    const gone = cut ? `<g class="edit-cut" stroke-width="${px(3, zoom)}" stroke-dasharray="${px(4, zoom)} ${px(3, zoom)}">${shapePath(cut)}</g>` : "";
    paintEditOverlay(overlay, "", gone + (s.refirst ? "" : crossSvg(s.clicks[0], zoom)) + tracking, zoom);
    return;
  }
  if (s.tool === "offset" && s.shapes[0] && s.cursor) {
    // The copy where the next click puts it: through the pointer, or the typed distance on its side.
    const shape = desk.sheet.shapes.find((one) => one.id === s.shapes[0]);
    const typedRaw = rawArg("distance").trim();
    const typed = typedRaw ? parseTypedLength(typedRaw, scaleOf(desk.sheet)) : null;
    const copy = shape ? offsetPreview(shape, s.cursor, typed !== null && typed > 0 ? typed : null) : null;
    paintEditOverlay(overlay, copy ? `<g data-offset-ghost>${shapePath(copy)}</g>` : "", tracking, zoom);
    return;
  }
  if (s.picking && s.lasso) {
    paintEditOverlay(overlay, "", lassoSvg(s, zoom), zoom);
    return;
  }
  if (s.tool === "patharray" && !s.picking) {
    paintPathArray(desk);
    return;
  }
  if (s.picking || !base) {
    paintEditOverlay(overlay, "", tracking, zoom);
    return;
  }
  if (s.tool === "zoomwindow" || s.tool === "cropplan") {
    // The window being drawn, as the pick box draws its own.
    const c = s.cursor ?? base;
    const x = Math.min(base.xIn, c.xIn) * PX_PER_IN, y = Math.min(base.yIn, c.yIn) * PX_PER_IN;
    const w = Math.abs(c.xIn - base.xIn) * PX_PER_IN, h = Math.abs(c.yIn - base.yIn) * PX_PER_IN;
    paintEditOverlay(overlay, "", `<rect class="edit-marquee ${pickBoxClass("window")}" stroke-width="${px(1, zoom)}" x="${x}" y="${y}" width="${w}" height="${h}" />`, zoom);
    return;
  }
  if (s.tool === "align") {
    // ALIGN: a band for each pair, and the pick where it would land.
    const pts = [...s.points, ...(s.cursor ? [s.cursor] : [])];
    const picks = picksOn(desk.sheet, desk.document.devices, currentItems());
    let placement: Placement | null = null;
    try {
      if (pts.length >= 4) placement = twoPointMatch([pts[0]!, pts[2]!], [pts[1]!, pts[3]!], modeOf("alignscale") === "yes");
      else if (pts.length >= 2) placement = translation(pts[1]!.xIn - pts[0]!.xIn, pts[1]!.yIn - pts[0]!.yIn);
    } catch {
      placement = null;
    }
    const bands = [pts[1] ? guideSvg(pts[0]!, pts[1], zoom) : "", pts[3] ? guideSvg(pts[2]!, pts[3], zoom) : ""].join("") + pts.map((p) => crossSvg(p, zoom)).join("");
    paintEditOverlay(overlay, placement ? ghostSvg(picks, [placement]) : "", bands + tracking, zoom);
    return;
  }
  const items = currentItems();
  const picks = picksOn(desk.sheet, desk.document.devices, items);
  const plan = planFor({ tool: s.tool, items, picks, base, cursor: s.cursor, scale: scaleOf(desk.sheet) });
  let marks = "";
  if (s.cursor && s.tool === "mirror") marks = guideSvg(base, s.cursor, zoom);
  else if (s.cursor && s.tool !== "polar") {
    const typed = s.tool === "move" || s.tool === "copy" || s.tool === "stretch" || s.tool === "array" ? targetPoint(base, s.cursor, scaleOf(desk.sheet), s.aim ?? s.cursor) : null;
    marks = bandSvg(base, typed ?? s.cursor, zoom, scaleOf(desk.sheet));
  }
  const ghosts = plan?.ghosts ? plan.ghosts.map((g) => ghostSvg(g.picks, [g.placement])).join("") : plan ? ghostSvg(picks, plan.placements) : "";
  paintEditOverlay(overlay, ghosts, marks + tracking, zoom);
}

/** Sends one action; a once command then hands the desk back to Select with the result picked. */
export function send(action: PlotAction, word: string, once: boolean, step?: { label: string; run: () => void }): boolean {
  const host = editHost.peek();
  if (!host) return false;
  const before = new Set(desk?.sheet.shapes.map((shape) => shape.id) ?? []);
  const corner0 = action.type === "filletLines" || action.type === "chamferLines" || action.type === "filletPolyline" || action.type === "chamferPolyline";
  // A once command's change and its hand back to Select in one paint, not two (the paint ends the edit).
  const oneGo = once && !corner0 && action.type !== "offsetLine" && action.type !== "drawTangentCircle";
  const ok = host.run(action, word, step, oneGo ? { tool: "select" } : undefined);
  if (ok && oneGo) return ok;
  const corner = action.type === "filletLines" || action.type === "chamferLines" || action.type === "filletPolyline" || action.type === "chamferPolyline";
  if (ok && (action.type === "offsetLine" || action.type === "drawTangentCircle" || corner) && desk) {
    // The model leaves these picks alone; Rayon leaves the result picked.
    const kept = action.type === "filletLines" || action.type === "chamferLines" ? [action.firstId, action.secondId] : action.type === "filletPolyline" || action.type === "chamferPolyline" ? [action.shapeId] : [];
    const made = desk.sheet.shapes.filter((shape) => !before.has(shape.id) || kept.includes(shape.id));
    if (made.length > 0) setPicks(made.map((shape) => ({ kind: "shape" as const, id: shape.id })));
  }
  if (ok && once) {
    endEdit();
    armTool.peek()?.("select");
    return ok;
  }
  // A click tool stays armed for the next one; a refused step starts over, with the reason still showing.
  const s = editSession();
  if (s) {
    s.points = [];
    s.shapes = [];
    s.clicks = [];
    s.cursor = null;
    s.typed = [];
  }
  repaint();
  return ok;
}

export function sendVerb(edit: EditVerb, word: string, once = true): boolean {
  if (!desk) return false;
  return send({ type: "editVerb", sheetId: desk.sheet.id, edit }, word, once);
}

/** Enter on a pick: the command moves on to its first point, or runs when it needs none. */
export function finishPicking(): void {
  const s = editSession();
  if (!s || !s.picking) return;
  const items = currentItems();
  if (items.length === 0) {
    say("Pick at least one Annotation or Block first");
    return;
  }
  if (s.tool === "patharray" && !items.some((item) => item.kind === "device")) {
    say("Pick a Block to place along the path");
    return;
  }
  if (s.tool === "explode" && !items.some((item) => item.kind === "shape" && desk?.sheet.shapes.some((shape) => shape.id === item.id && canExplode(shape)))) {
    // Nothing here to split: say what to pick, and keep asking for it.
    say("Explode splits a Polyline, a Polygon or a Rectangle into Lines. Pick one.");
    setPicks([]);
    return;
  }
  s.picking = false;
  if (s.tool === "join") {
    sendVerb({ verb: "join", items }, "Joined");
    return;
  }
  if (s.tool === "explode") {
    sendVerb({ verb: "explode", items }, "Exploded");
    return;
  }
  repaint();
}

/**
 * Called on every paint of the desk. A new tool starts a fresh command:
 * with a selection it skips the pick step, as Rayon does.
 */
export function syncEditCommand(next: EditDesk, tool: string): void {
  desk = next;
  const current = editSession();
  if (!isEditTool(tool)) {
    if (current) endEdit();
    return;
  }
  if (!current || current.tool !== tool || current.sheetId !== next.sheet.id) {
    const needsPick = (PICK_TOOLS as readonly string[]).includes(tool);
    const preselected = currentItems().length > 0;
    const s0 = startEdit(tool as EditTool, next.sheet.id, needsPick && !preselected);
    if (gripStart) {
      takeGrip(s0);
      repaint();
      return;
    }
    if (tool === "offset") {
      const preset = offsetPreset(next.document, next.sheet);
      if (preset) s0.shapes = [preset];
    }
    if (preselected && anyLocked(next.document, next.sheet, currentItems())) {
      queueMicrotask(() => say("Part of the pick is on a locked Layer. Unlock it first.", "error"));
    }
    if (tool === "stretch" && preselected) {
      // Stretch needs the crossing round the points to move: it always asks for one, from a clean pick.
      editSession()!.picking = true;
      queueMicrotask(() => setPicks([]));
    }
    if (tool === "patharray" && preselected && !currentItems().some((item) => item.kind === "device")) {
      // Path array places Blocks: a pick of Annotations alone asks for a Block first.
      editSession()!.picking = true;
    }
    if (needsPick && preselected && (tool === "join" || tool === "explode")) {
      const s = editSession()!;
      s.picking = true;
      queueMicrotask(finishPicking);
    }
  }
  repaint();
}

/** A grip handed to the edit command (startGripModes), picked up by the next session start. */
let gripStart: { base: Point; items: readonly PickItem[]; held: { x: number; y: number } | null; copy?: boolean } | null = null;
/** Half the side of the window round a grip in Stretch: catches the grip's own point and any on it. */
const GRIP_REACH_IN = 0.02;

/**
 * AutoCAD's grip modes (Autodesk, "To Edit Objects Using Grips"): from a
 * grip, Space cycles Stretch, Move, Rotate, Scale and Mirror, each about the
 * grip. Each mode is the matching edit command with the grip as its base
 * point; Stretch is Stretch with a small window round the grip, so the grip
 * and any point on it move, as AutoCAD moves every grip under the hot one.
 */
export function startGripModes(base: Point, items: readonly PickItem[], mode: GripMode = "move", held: { x: number; y: number } | null = pointerNow, copy = false): void {
  gripStart = { base, items, held, copy };
  setPicks(items);
  armTool.peek()?.(mode);
  const s = editSession();
  // The tool was already armed (no paint): take the grip here.
  if (gripStart && s && s.tool === mode) takeGrip(s);
}

function takeGrip(s: EditSession): void {
  const start = gripStart;
  if (!start) return;
  gripStart = null;
  s.picking = false;
  s.points = [start.base];
  s.cursor = start.base;
  s.grip = true;
  s.gripHeld = start.held;
  s.gripCopy = start.copy === true;
  s.active = s.tool === "rotate" ? "angle" : s.tool === "scale" ? "factor" : s.tool === "mirror" ? null : "distance";
  if (s.tool === "stretch") {
    const r = GRIP_REACH_IN, { xIn: x, yIn: y } = start.base;
    s.window = [{ xIn: x - r, yIn: y - r }, { xIn: x + r, yIn: y - r }, { xIn: x + r, yIn: y + r }, { xIn: x - r, yIn: y + r }];
    s.whole = [];
  }
}

/** Space on a grip's command: the next mode, from the same grip and pick. */
export function nextGripMode(): boolean {
  const s = editSession();
  if (!s?.grip || !s.points[0]) return false;
  const at = GRIP_MODES.indexOf(s.tool as GripMode);
  const next = GRIP_MODES[(at + 1) % GRIP_MODES.length]!;
  startGripModes(s.points[0], currentItems(), next, s.gripHeld ?? null, s.gripCopy === true);
  return true;
}

let pointerNow: { x: number; y: number } | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("pointermove", (event) => { pointerNow = event.buttons ? { x: event.clientX, y: event.clientY } : null; }, { capture: true, passive: true });
}

export function setPicks(items: readonly PickItem[]): void {
  selectItems.peek()?.(items);
}

export function promptWord(): string {
  return promptNow(currentItems().length);
}

/** Grip menu: go straight to a mode, as AutoCAD's right-click on a hot grip lists them all. */
export function setGripMode(mode: GripMode): void {
  const s = editSession();
  if (!s?.grip || !s.points[0] || s.tool === mode) return;
  startGripModes(s.points[0], currentItems(), mode, null, s.gripCopy === true);
}

/** Grip menu's Base Point: the next click sets a new base point instead of placing. */
export function askGripBase(): void {
  const s = editSession();
  if (!s?.grip) return;
  s.gripRebase = true;
  repaint();
}

/** Grip menu's Copy: copies on or off. */
export function toggleGripCopy(): void {
  const s = editSession();
  if (!s?.grip) return;
  s.gripCopy = !s.gripCopy;
  repaint();
}

/** Grip menu's Exit: grips off, the pick kept. */
export function exitGrip(): void {
  if (!editSession()?.grip) return;
  endEdit();
  armTool.peek()?.("select");
}

/** Grip menu's Undo: takes back the last copy this grip made, and stays on the grip. */
export function undoGripCopy(): void {
  const s = editSession();
  if (!s?.grip || !(s.copies ?? 0)) return;
  const items = currentItems();
  document.querySelector<HTMLButtonElement>("[data-history=undo]")?.click();
  const next = editSession();
  if (!next) return;
  next.copies = Math.max(0, (next.copies ?? 1) - 1);
  if (next.copies === 0) next.gripStep = undefined;
  setPicks(items);
  repaint();
}
