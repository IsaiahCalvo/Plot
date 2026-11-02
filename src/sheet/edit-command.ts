import type { EditVerb } from "../document/edit-verbs.ts";
import { picksOn } from "../document/edit-shared.ts";
import { type Point } from "../document/geom.ts";
import type { PlotAction, PlotDocument, PickItem } from "../document/model.ts";
import { pageScaleOf } from "../document/scale.ts";
import type { Sheet } from "../document/sheet.ts";
import { snapPoint, type SnapHit } from "../document/snap.ts";
import { crossSvg, snapGlyphSvg } from "./canvas-feedback.ts";
import { noteSnap, orthoNow, trackingSvg, trackPoint } from "./tracking-ui.ts";
import { onAxis, segmentAxis } from "./draw-ui.ts";
import { promptHtml } from "../shell/command-bar.ts";
import { armTool, selectItems, statusFacts } from "../shell/contracts.ts";
import { repaintEditBar } from "./edit-bar.ts";
import { planFor, targetPoint } from "./edit-commit.ts";
import { bandSvg, editOverlay, ghostSvg, guideSvg, paintEditOverlay } from "./edit-preview.ts";
import { anyLocked, editableItems } from "./edit-pick.ts";
import { editHost, isEditTool, PICK_TOOLS, type EditTool } from "./edit-spec.ts";
import { editSession, endEdit, promptNow, startEdit } from "./edit-state.ts";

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
  const devices = desk.document.devices;
  const hit = snapOn ? snapPoint({ cursor: raw, sheet: desk.sheet, devices, from, zoom: desk.zoom(), deviceSnap: "last" }) : null;
  noteSnap(hit, snapOn);
  editSnap = hit;
  if (hit) return hit.point;
  // Ortho (F8, Shift flips it): square from the base point, as AutoCAD's MOVE and COPY under ORTHOMODE.
  const axis = from && orthoNow(shift) ? segmentAxis(from, raw, true) : null;
  const held = axis ? onAxis(axis, raw) : null;
  if (held) return held;
  const guided = trackPoint({ cursor: raw, sheet: desk.sheet, devices, zoom: desk.zoom(), base: from, axis, deviceSnap: "last", snapOn });
  return guided?.point ?? held ?? raw;
}

export function paintPreview(): void {
  const s = editSession();
  if (!desk || !s) return;
  const overlay = editOverlay(desk.desk, desk.sheet);
  const zoom = desk.zoom();
  const base = s.points[0];
  const glyph = editSnap && !s.picking ? crossSvg(editSnap.point, zoom, 15) + snapGlyphSvg(editSnap, zoom) : "";
  const tracking = s.picking ? "" : glyph + trackingSvg(zoom, scaleOf(desk.sheet));
  if (s.picking || !base) {
    paintEditOverlay(overlay, "", tracking, zoom);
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
    say("Pick at least one Shape or Device first");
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
    startEdit(tool as EditTool, next.sheet.id, needsPick && !preselected);
    if (preselected && anyLocked(next.document, next.sheet, currentItems())) {
      queueMicrotask(() => say("Part of the pick is on a locked Layer. Unlock it first.", "error"));
    }
    if (tool === "stretch" && preselected) {
      // Stretch needs the crossing round the points to move: it always asks for one, from a clean pick.
      editSession()!.picking = true;
      queueMicrotask(() => setPicks([]));
    }
    if (needsPick && preselected && (tool === "join" || tool === "explode")) {
      const s = editSession()!;
      s.picking = true;
      queueMicrotask(finishPicking);
    }
  }
  repaint();
}

export function setPicks(items: readonly PickItem[]): void {
  selectItems.peek()?.(items);
}

export function promptWord(): string {
  return promptNow(currentItems().length);
}
