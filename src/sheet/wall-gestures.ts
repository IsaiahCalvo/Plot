import type { Point } from "../document/geom.ts";
import { isLayerLocked } from "../document/layers.ts";
import type { PlotAction } from "../document/model.ts";
import { offCanvas, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { armTool, selectItems } from "../shell/contracts.ts";
import { chromeState } from "../shell/chrome-state.ts";
import { burstAction, panelAction } from "../shell/selection-panel.ts";
import { PX_PER_IN } from "./camera.ts";
import type { DeskTool } from "./draw-ui.ts";
import { draftOpeningWidthIn, focusedOpening, setFocusedOpening, setOpeningSwingNext, setZoneTraceCorners, wallDraft } from "./wall-focus.ts";
import { roomsOn } from "../document/wall-actions.ts";
import { pointInRing } from "../document/wall-geometry.ts";
import { paintCommandPrompt } from "../shell/command-bar.ts";
import { nearestWall, openingGhostSvg, openingOf, placeOn, swingFor } from "./wall-tools.ts";
import { sheetScale } from "../document/wall-scene.ts";
import { clampOpening, isOneClickKind, LAYER_WALLS, MIN_OPENING_IN, OPENING_WORD, wallLength, type Opening, type WallGeom } from "../document/walls.ts";
import { projectOnWall } from "../document/openings.ts";
import { nudgeDelta } from "../document/drawing-geometry.ts";
import { arrowToPlanAxis } from "./viewport-camera.ts";
import { pressesButton } from "../shell/own-keys.ts";

type Anchor = { wallId: string; geom: WallGeom; opening: Opening };
/** A press in the Opening tool: a plain click puts the draft width under the pointer; a drag along the Wall sets the width jamb to jamb. */
type Stretch = { pointerId: number; wallId: string; geom: WallGeom; s0: number; side: 1 | -1; start: Point; moved: boolean; click: Opening; opening: Opening };
type Slide = { pointerId: number; wallId: string; openingId: string; start: Point; moved: boolean; to: { wallId: string; offsetIn: number } | null };

function send(action: PlotAction, done: string): void {
  panelAction.peek()?.(action, done);
}

/** Take one door or window out of its Wall; the Wall stays. The canvas menu's Delete on a picked opening. */
export function deleteOpening(focus: { wallId: string; openingId: string }): void {
  const sheetId = ctx?.sheet.id;
  if (!sheetId) return;
  setFocusedOpening(null);
  send({ type: "editWalls", sheetId, edit: { op: "deleteOpening", shapeId: focus.wallId, openingId: focus.openingId } }, "Deleted the opening");
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

type Ctx = {
  viewport: HTMLElement;
  overlay: SVGSVGElement | null;
  sheet: Sheet;
  tool: DeskTool;
  pointFrom: (event: { clientX: number; clientY: number }) => Point;
  zoom: () => number;
};

/**
 * The latest paint's desk. A press on a door repaints the desk (it selects the
 * Wall), so a slide in flight reads the desk through this rather than holding
 * the one it started on, and its window listeners outlive the repaint.
 */
let ctx: Ctx | null = null;
let anchor: Anchor | null = null;
let slide: Slide | null = null;
let stretch: Stretch | null = null;
/** D#5: the corners of a room he traces by clicks, where no Walls close it (a PDF plan). Null when not tracing. */
let trace: Point[] | null = null;
/** How near the first corner a click closes the trace, in screen pixels. */
const CLOSE_TRACE_PX = 8;

function setTrace(next: Point[] | null): void {
  trace = next;
  setZoneTraceCorners(next ? next.length : null);
  if (typeof document !== "undefined") paintCommandPrompt(document, "zone", 0);
}

/** The traced corners so far, and a dashed run to the pointer, closed back to the first corner. */
export function zoneTraceSvg(points: readonly Point[], cursor: Point | null): string {
  const all = cursor ? [...points, cursor] : [...points];
  if (all.length === 0) return "";
  const xy = (p: Point): string => `${p.xIn * PX_PER_IN} ${p.yIn * PX_PER_IN}`;
  const d = `M${all.map(xy).join(" L")}${all.length > 2 ? " Z" : ""}`;
  const dots = points.map((p) => `<circle cx="${p.xIn * PX_PER_IN}" cy="${p.yIn * PX_PER_IN}" r="3" />`).join("");
  return `<g class="zone-trace" data-zone-trace fill="#a1620714" stroke="#a16207" stroke-width="1.5" stroke-dasharray="6 4"><path d="${d}" />${dots}</g>`;
}

function finishTrace(c: Ctx): void {
  const points = trace;
  if (!points || points.length < 3) return;
  setTrace(null);
  paint("");
  const id = crypto.randomUUID();
  send({ type: "outlineZone", sheetId: c.sheet.id, points, name: "", id }, "Added a Location");
  afterZone(id);
}

/** Once: Rayon leaves what it just placed picked, with its name ready to type. */
function afterZone(id: string): void {
  if (chromeState().drawRepeat === "once" && ctx?.sheet.shapes.some((shape) => shape.id === id)) {
    armTool.peek()?.("select");
    selectItems.peek()?.([{ kind: "shape", id }]);
    // Review 8: as after a divider's split, its name is ready to type.
    requestAnimationFrame(() => {
      const field = document.querySelector<HTMLInputElement>('[data-wall-edit="zone-name"]');
      field?.focus({ preventScroll: true });
      field?.select();
    });
  }
}

/** Sets or clears the first click, and steps the command bar's words with it. */
function setAnchor(next: Anchor | null): void {
  anchor = next;
  setOpeningSwingNext(next !== null);
  if (typeof document !== "undefined") paintCommandPrompt(document, "opening", 0);
}

function paint(svg: string): void {
  const overlay = ctx?.overlay;
  if (!ctx || !overlay) {
    return;
  }
  const view = viewportBoxInches(ctx.sheet);
  overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  overlay.innerHTML = svg;
}

function ghostAt(c: Ctx, point: Point): Anchor | null {
  if (anchor) {
    const opening = isOneClickKind(wallDraft.openingKind) ? anchor.opening : swingFor(anchor.geom, anchor.opening, point);
    return { ...anchor, opening };
  }
  const hit = nearestWall(c.sheet, point, c.zoom());
  if (!hit) {
    return null;
  }
  return { wallId: hit.wall.id, geom: hit.wall.geom, opening: placeOn(hit, wallDraft.openingKind, draftOpeningWidthIn(sheetScale(c.sheet))) };
}

function place(c: Ctx, ghost: Anchor): void {
  const id = crypto.randomUUID();
  const { kind, offsetIn, widthIn, side, hinge } = ghost.opening;
  setAnchor(null);
  paint("");
  const once = chromeState().drawRepeat === "once";
  send({ type: "editWalls", sheetId: c.sheet.id, edit: { op: "addOpening", shapeId: ghost.wallId, id, kind, offsetIn, widthIn, side, hinge } }, `Placed a ${OPENING_WORD[kind]}`);
  if (once) {
    // Rayon leaves what it just placed picked: the Wall selected, this opening in it.
    armTool.peek()?.("select");
    setFocusedOpening({ wallId: ghost.wallId, openingId: id });
    selectItems.peek()?.([{ kind: "shape", id: ghost.wallId }]);
  }
}

function onToolDown(event: PointerEvent): void {
  const c = ctx;
  if (!c || event.button !== 0 || (c.tool !== "opening" && c.tool !== "zone")) {
    return;
  }
  const view = viewportBoxInches(c.sheet);
  const point = c.pointFrom(event);
  if (offCanvas(c.sheet, point.xIn, point.yIn)) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (c.tool === "zone") {
    if (trace) {
      const first = trace[0];
      const nearFirst = first && Math.hypot(point.xIn - first.xIn, point.yIn - first.yIn) * PX_PER_IN * c.zoom() <= CLOSE_TRACE_PX;
      if (nearFirst && trace.length >= 3) finishTrace(c);
      else {
        setTrace([...trace, point]);
        paint(zoneTraceSvg(trace!, null));
      }
      return;
    }
    // A PDF plan's rooms are not Plot Walls (D#5): the click that finds no room starts a trace by corners.
    if (!roomsOn(c.sheet).some((ring) => pointInRing(point, ring))) {
      setTrace([]);
      return;
    }
    const id = crypto.randomUUID();
    send({ type: "drawZone", sheetId: c.sheet.id, at: point, id }, "Added a Location");
    afterZone(id);
    return;
  }
  const ghost = ghostAt(c, point);
  if (!ghost) {
    return;
  }
  if (anchor) {
    place(c, ghost);
    return;
  }
  // The first press waits for its release: a drag along the Wall measures the
  // hole from jamb to jamb, as Rayon's and AutoCAD's two-point openings do.
  const at = projectOnWall(ghost.geom, point);
  stretch = { pointerId: event.pointerId, wallId: ghost.wallId, geom: ghost.geom, s0: at.s, side: at.side, start: point, moved: false, click: ghost.opening, opening: ghost.opening };
  window.addEventListener("pointermove", onStretchMove);
  window.addEventListener("pointerup", onStretchUp);
  window.addEventListener("pointercancel", endStretch);
  paint(openingGhostSvg(ghost.geom, ghost.opening));
}

/** The hole a drag from `s0` to the pointer cuts: its two jambs where the press and the pointer fall on the Wall. */
export function stretchedOpening(geom: WallGeom, s0: number, point: Point, base: Opening): Opening {
  const length = wallLength(geom);
  const a = Math.max(0, Math.min(length, s0));
  const b = Math.max(0, Math.min(length, projectOnWall(geom, point).s));
  const widthIn = Math.max(MIN_OPENING_IN, Math.abs(b - a));
  // The leaf hangs on the jamb pressed first, as a door is drawn hinge first.
  return clampOpening({ ...base, offsetIn: (a + b) / 2, widthIn, hinge: b >= a ? "start" : "end" }, length);
}

function onStretchMove(event: PointerEvent): void {
  const c = ctx;
  const s = stretch;
  if (!c || !s || event.pointerId !== s.pointerId) {
    return;
  }
  const point = c.pointFrom(event);
  const travelPx = Math.hypot(point.xIn - s.start.xIn, point.yIn - s.start.yIn) * PX_PER_IN * c.zoom();
  if (!s.moved && travelPx < 4) {
    return;
  }
  s.moved = true;
  s.opening = stretchedOpening(s.geom, s.s0, point, s.click);
  paint(openingGhostSvg(s.geom, s.opening));
}

function endStretch(): void {
  stretch = null;
  window.removeEventListener("pointermove", onStretchMove);
  window.removeEventListener("pointerup", onStretchUp);
  window.removeEventListener("pointercancel", endStretch);
}

function onStretchUp(event: PointerEvent): void {
  const c = ctx;
  const s = stretch;
  if (!c || !s || event.pointerId !== s.pointerId) {
    return;
  }
  endStretch();
  const opening = s.moved ? s.opening : s.click;
  const ghost: Anchor = { wallId: s.wallId, geom: s.geom, opening };
  if (isOneClickKind(opening.kind)) {
    place(c, ghost);
    return;
  }
  setAnchor(ghost);
  paint(openingGhostSvg(s.geom, s.moved ? opening : swingFor(s.geom, opening, c.pointFrom(event))));
}

function onToolMove(event: PointerEvent): void {
  const c = ctx;
  if (c && c.tool === "zone" && trace && trace.length > 0) {
    paint(zoneTraceSvg(trace, c.pointFrom(event)));
    return;
  }
  if (!c || c.tool !== "opening" || slide || stretch) {
    return;
  }
  const ghost = ghostAt(c, c.pointFrom(event));
  paint(ghost ? openingGhostSvg(ghost.geom, ghost.opening) : "");
}

function onSelectDown(event: PointerEvent): void {
  const c = ctx;
  if (!c || c.tool !== "select" || event.button !== 0) {
    return;
  }
  const hit = event.target instanceof Element ? event.target.closest<SVGElement>("[data-opening-id]") : null;
  const wallId = hit?.getAttribute("data-opening-wall");
  const openingId = hit?.getAttribute("data-opening-id");
  if (!hit || !wallId || !openingId || !c.viewport.contains(hit)) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  setFocusedOpening({ wallId, openingId });
  const found = openingOf(c.sheet, wallId, openingId);
  const locked = !found || isLayerLocked(c.sheet.layerStates, found.opening.layerId) || isLayerLocked(c.sheet.layerStates, LAYER_WALLS);
  if (!locked) {
    slide = { pointerId: event.pointerId, wallId, openingId, start: c.pointFrom(event), moved: false, to: null };
    window.addEventListener("pointermove", onSlideMove);
    window.addEventListener("pointerup", onSlideUp);
    window.addEventListener("pointercancel", endSlide);
  }
  selectItems.peek()?.([{ kind: "shape", id: wallId }]);
}

function onSlideMove(event: PointerEvent): void {
  const c = ctx;
  if (!c || !slide || event.pointerId !== slide.pointerId) {
    return;
  }
  const point = c.pointFrom(event);
  const travelPx = Math.hypot(point.xIn - slide.start.xIn, point.yIn - slide.start.yIn) * PX_PER_IN * c.zoom();
  if (!slide.moved && travelPx < 4) {
    return;
  }
  slide.moved = true;
  const found = openingOf(c.sheet, slide.wallId, slide.openingId);
  const hit = nearestWall(c.sheet, point, c.zoom());
  if (!found || !hit) {
    slide.to = null;
    paint("");
    return;
  }
  const moved = { ...placeOn(hit, found.opening.kind, found.opening.widthIn), side: found.opening.side, hinge: found.opening.hinge };
  slide.to = { wallId: hit.wall.id, offsetIn: moved.offsetIn };
  paint(openingGhostSvg(hit.wall.geom, moved));
}

function endSlide(): void {
  slide = null;
  window.removeEventListener("pointermove", onSlideMove);
  window.removeEventListener("pointerup", onSlideUp);
  window.removeEventListener("pointercancel", endSlide);
  paint("");
}

function onSlideUp(event: PointerEvent): void {
  const c = ctx;
  const done = slide;
  if (!c || !done || event.pointerId !== done.pointerId) {
    return;
  }
  endSlide();
  if (done.moved && done.to) {
    const edit = { op: "moveOpening" as const, shapeId: done.wallId, openingId: done.openingId, toShapeId: done.to.wallId, offsetIn: done.to.offsetIn };
    send({ type: "editWalls", sheetId: c.sheet.id, edit }, "Moved the opening");
    setFocusedOpening({ wallId: done.to.wallId, openingId: done.openingId });
    if (done.to.wallId !== done.wallId) {
      selectItems.peek()?.([{ kind: "shape", id: done.to.wallId }]);
    }
  }
}

function onKey(event: KeyboardEvent): void {
  const c = ctx;
  if (!c || isTyping(event.target) || pressesButton(event)) {
    return;
  }
  if (trace && c.tool === "zone") {
    if (event.key === "Escape" || (event.key === "Enter" && trace.length >= 3) || event.key === "Backspace") {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === "Enter") finishTrace(c);
      else if (event.key === "Backspace" && trace.length > 0) {
        setTrace(trace.slice(0, -1));
        paint(zoneTraceSvg(trace!, null));
      } else {
        // Esc drops the trace; the tool stays armed, as one Esc is one step back.
        setTrace(null);
        paint("");
      }
      return;
    }
  }
  if (event.key === "Escape" && (anchor || slide || stretch)) {
    event.preventDefault();
    event.stopPropagation();
    setAnchor(null);
    endSlide();
    endStretch();
    paint("");
    return;
  }
  const focus = focusedOpening();
  // Arrows slide a picked door or window along its Wall. They used to nudge the
  // whole Wall, door and all, and stretch the walls joined to it. An arrow
  // square to the Wall does nothing: an opening has nowhere to go that way.
  const step = c.tool === "select" && focus && !event.ctrlKey && !event.metaKey && !event.altKey ? nudgeDelta(event.key, event) : null;
  if (step && focus) {
    const found = openingOf(c.sheet, focus.wallId, focus.openingId);
    if (!found) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const along = arrowToPlanAxis(step.dxIn, step.dyIn);
    const length = wallLength(found.geom);
    const by = length > 0 ? (along.dx * (found.geom.b.xIn - found.geom.a.xIn) + along.dy * (found.geom.b.yIn - found.geom.a.yIn)) / length : 0;
    if (Math.abs(by) < 1e-9) return;
    const edit = { op: "moveOpening" as const, shapeId: focus.wallId, openingId: focus.openingId, toShapeId: focus.wallId, offsetIn: found.opening.offsetIn + by };
    // One Undo step for a burst of presses, as a Device nudge is.
    burstAction.peek()?.(`nudge:opening:${focus.openingId}`, { type: "editWalls", sheetId: c.sheet.id, edit }, "Nudge", "Moved the opening");
    return;
  }
  if (c.tool === "select" && focus && (event.key === "Delete" || event.key === "Backspace")) {
    event.preventDefault();
    // Immediate: the Select tool's own Delete sits on the same window and
    // would take the whole host Wall with the door.
    event.stopImmediatePropagation();
    setFocusedOpening(null);
    send({ type: "editWalls", sheetId: c.sheet.id, edit: { op: "deleteOpening", shapeId: focus.wallId, openingId: focus.openingId } }, "Deleted the opening");
  }
}

let installed = false;

/**
 * Binds the Opening and Zone tools and the Select-tool gestures on a door or
 * window. `bindDesk` calls it on every paint with the fresh desk; the window
 * listeners are installed once and read that desk through `ctx`.
 */
export function bindWallGestures(next: Ctx): () => void {
  if (ctx?.tool !== next.tool || ctx?.sheet.id !== next.sheet.id) {
    anchor = null;
    if (trace) setTrace(null);
    endStretch();
    setOpeningSwingNext(false);
  }
  ctx = next;
  if (!installed && typeof window !== "undefined") {
    installed = true;
    window.addEventListener("pointerdown", onSelectDown, true);
    window.addEventListener("keydown", onKey, true);
  }
  next.viewport.addEventListener("pointerdown", onToolDown, true);
  next.viewport.addEventListener("pointermove", onToolMove);
  return () => {
    next.viewport.removeEventListener("pointerdown", onToolDown, true);
    next.viewport.removeEventListener("pointermove", onToolMove);
  };
}

