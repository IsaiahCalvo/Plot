import type { Point } from "../document/geom.ts";
import { isLayerLocked } from "../document/layers.ts";
import type { PlotAction } from "../document/model.ts";
import { offCanvas, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { armTool, selectItems } from "../shell/contracts.ts";
import { chromeState } from "../shell/chrome-state.ts";
import { burstAction, panelAction } from "../shell/selection-panel.ts";
import { PX_PER_IN } from "./camera.ts";
import type { DeskTool } from "./draw-ui.ts";
import { draftOpeningWidthIn, focusedOpening, setFocusedOpening, setOpeningSwingNext, wallDraft } from "./wall-focus.ts";
import { paintCommandPrompt } from "../shell/command-bar.ts";
import { nearestWall, openingGhostSvg, openingOf, placeOn, swingFor } from "./wall-tools.ts";
import { sheetScale } from "../document/wall-scene.ts";
import { LAYER_WALLS, OPENING_WORD, wallLength, type Opening, type WallGeom } from "../document/walls.ts";
import { nudgeDelta } from "../document/drawing-geometry.ts";
import { arrowToPlanAxis } from "./viewport-camera.ts";

type Anchor = { wallId: string; geom: WallGeom; opening: Opening };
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
    const opening = wallDraft.openingKind === "window" ? anchor.opening : swingFor(anchor.geom, anchor.opening, point);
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
    const id = crypto.randomUUID();
    send({ type: "drawZone", sheetId: c.sheet.id, at: point, id }, "Added a Zone");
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
    return;
  }
  const ghost = ghostAt(c, point);
  if (!ghost) {
    return;
  }
  if (anchor || wallDraft.openingKind === "window") {
    place(c, ghost);
    return;
  }
  setAnchor(ghost);
  paint(openingGhostSvg(ghost.geom, swingFor(ghost.geom, ghost.opening, point)));
}

function onToolMove(event: PointerEvent): void {
  const c = ctx;
  if (!c || c.tool !== "opening" || slide) {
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
  if (!c || isTyping(event.target)) {
    return;
  }
  if (event.key === "Escape" && (anchor || slide)) {
    event.preventDefault();
    event.stopPropagation();
    setAnchor(null);
    endSlide();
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

