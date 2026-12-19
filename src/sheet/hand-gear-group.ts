import { viewportBoxInches } from "../document/sheet.ts";
import { boxPart, boxRects, findBox, GRID_IN, handArea, type HandBox, type HandLayout } from "../document/hand-gear.ts";
import type { AlignTo } from "../document/edit-arrange.ts";
import { ALIGN_ROW } from "./edit-spec.ts";
import { primaryShifts } from "./box-align.ts";
import { movedLayout, type HandGearAction } from "../document/hand-gear-actions.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { sheetHost } from "./sheet-manage.ts";
import { pickFrame } from "./frame-pick.ts";
import { insideArea, paperPressOn, startAreaSelect } from "./area-select.ts";
import { handPicks, handSheetOf, runHand, setHandPick, setHandPicks } from "./hand-gear-pick.ts";
import { dragStepFor, landingAt, markDragging, paintLive, setCancelDrag, svgPoint, type DragStart } from "./hand-gear-desk.ts";
import { watchCopyKey } from "./copy-drag.ts";
import { handCopyAt, type HandCopy } from "./hand-gear-copy.ts";

/**
 * Several boxes at once on a layout he draws himself, as Visio picks and
 * moves a selection ("Select shapes on a page"; "Keyboard shortcuts for
 * Visio": Ctrl+A, the arrows): a drag from empty paper picks the boxes
 * wholly inside it (area-select.ts), Shift or Ctrl adds, Ctrl+A picks them
 * all, and a drag on any picked box moves the whole pick under the pointer
 * as one undo step. Gear in a picked rack rides with its rack.
 */

const SLOP_PX = 4;
type Sheetish = NonNullable<ReturnType<typeof handSheetOf>>;

/** The picked boxes that move themselves: gear whose rack is picked too rides with the rack. */
function movers(layout: HandLayout, ids: readonly string[], lead: string): HandBox[] {
  const set = new Set(ids);
  const boxes = ids.flatMap((id) => findBox(layout, id) ?? []).filter((b) => !(b.rack && set.has(b.rack.box)));
  return [...boxes.filter((b) => b.id === lead), ...boxes.filter((b) => b.id !== lead)];
}

/** The layout with each mover shifted by (dx, dy) Viewport inches from where its hit started, and each landing. */
function shifted(sheet: Sheetish, boxes: readonly HandBox[], from: ReadonlyMap<string, { x: number; y: number }>, dx: number, dy: number, step?: number): { layout: HandLayout; spots: { id: string; x: number; y: number }[] } {
  let layout = sheet.handLayout;
  const view = viewportBoxInches(sheet);
  const spots: { id: string; x: number; y: number }[] = [];
  for (const box of boxes) {
    const part = boxPart(box);
    const at = from.get(box.id);
    const now = findBox(layout, box.id);
    if (!part || !at || !now) continue;
    const land = landingAt({ ...sheet, handLayout: layout }, part, at.x + dx, at.y + dy, box.id, step);
    layout = movedLayout(layout, view, now, land.real.x, land.real.y, undefined, step).layout;
    spots.push({ id: box.id, x: land.real.x, y: land.real.y });
  }
  return { layout, spots };
}

/** A press on a box of a group pick: the whole pick follows the pointer; a click picks that box alone. */
export function startGroupDrag(event: PointerEvent, svg: SVGSVGElement, lead: string, ids: readonly string[], how: DragStart = {}): void {
  const sheet = handSheetOf(sheetHost.peek()?.document(), svg.dataset.handSheet);
  const start = svgPoint(svg, event.clientX, event.clientY);
  if (!sheet || !start) return;
  const boxes = movers(sheet.handLayout, ids, lead);
  const from = new Map(boxes.map((b) => {
    const hit = svg.querySelector(`[data-hand-box="${CSS.escape(b.id)}"]`);
    return [b.id, { x: Number(hit?.getAttribute("x")), y: Number(hit?.getAttribute("y")) }] as const;
  }));
  const sx = event.clientX, sy = event.clientY;
  let dragging = false, frame = 0, shown = "";
  let pending: { dx: number; dy: number } | null = null;
  let last: ReturnType<typeof shifted> | null = null;
  let seen: { dx: number; dy: number } | null = null;
  let copied: HandCopy | null = null;
  const scale = handArea(sheet.handLayout, viewportBoxInches(sheet)).s;
  const step = dragStepFor(svg, sheet);
  // Ctrl/Cmd pressed or let go mid-drag swaps copy and move at once (draw.io's key handler).
  const keys = watchCopyKey(Boolean(how.copy), () => {
    shown = "";
    if (dragging && seen) { pending = seen; if (!frame) frame = requestAnimationFrame(paint); }
  });
  const paint = (): void => {
    frame = 0;
    if (!pending) return;
    if (keys.copy()) {
      // The pick stays home; its copies are drawn where the drop puts them.
      copied = handCopyAt(sheet, ids, pending.dx / scale, pending.dy / scale) ?? copied;
      pending = null;
      const key = `copy:${JSON.stringify(copied?.layout.boxes.filter((b) => copied!.ids.includes(b.id)))}`;
      if (!copied || key === shown) return;
      shown = key;
      paintLive(svg, sheet, copied.layout, null);
      markDragging(svg, copied.ids);
      return;
    }
    last = shifted(sheet, boxes, from, pending.dx, pending.dy, step);
    pending = null;
    const key = JSON.stringify(last.spots);
    if (key === shown) return;
    shown = key;
    paintLive(svg, sheet, last.layout, null);
    boxes.forEach((b) => svg.querySelector(`[data-hand-box="${CSS.escape(b.id)}"]`)?.classList.add("is-dragging"));
  };
  const move = (e: PointerEvent): void => {
    if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    // The card shuts as the drag starts, as a lone box's does, so it never trails the boxes or fades out on the drop.
    if (!dragging) setHandPicks(sheet.id, ids, false);
    dragging = true;
    const p = svgPoint(svg, e.clientX, e.clientY);
    if (!p) return;
    let dx = p.x - start.x, dy = p.y - start.y;
    // Shift holds the move to one axis (Visio: "hold down SHIFT while you drag").
    if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    pending = { dx, dy };
    seen = pending;
    keys.see(e);
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const stop = (): void => {
    keys.stop();
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", done, true);
    window.removeEventListener("pointercancel", done, true);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    setCancelDrag(null);
  };
  const putBack = (): void => {
    stop();
    if (shown) paintLive(svg, sheet, null, null);
    setHandPicks(sheet.id, ids, false);
  };
  const done = (e: PointerEvent): void => {
    // The keys at the release decide copy or move (draw.io reads them on mouse up).
    if (e.type !== "pointercancel") keys.see(e);
    if (pending) paint();
    const copy = keys.copy();
    stop();
    if (!dragging) {
      if (how.click) how.click();
      else setHandPick({ sheetId: sheet.id, boxId: lead });
      return;
    }
    if (e.type === "pointercancel") { putBack(); return; }
    if (copy) {
      if (!copied) { putBack(); return; }
      // One undo step; the copies are left picked, as draw.io picks its clones.
      const ok = runHand(copied.actions, "Copy boxes", `Copied ${copied.ids.length} boxes. Ctrl+Z takes them off.`);
      if (ok) setHandPicks(sheet.id, copied.ids, false);
      else putBack();
      return;
    }
    if (!last) { putBack(); return; }
    setHandPicks(sheet.id, ids, false);
    const ok = runHand(last.spots.map((s) => ({ type: "moveHandBox" as const, sheetId: sheet.id, box: s.id, xIn: s.x, yIn: s.y, step })), "Move boxes", `Moved ${ids.length} boxes`);
    if (!ok) putBack();
  };
  setCancelDrag(putBack);
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", done, true);
  window.addEventListener("pointercancel", done, true);
}

/** The arrows on a group pick: a grid step (Shift: one screen pixel); rack gear left in its rack goes up or down a U. */
export function nudgeGroup(key: string, fine: boolean, pixelIn: number): boolean {
  const picks = handPicks();
  const sheet = handSheetOf(sheetHost.peek()?.document(), picks[0]?.sheetId);
  if (!sheet || picks.length < 2 || sheetHost.peek()?.current() !== sheet.id) return false;
  const grid = GRID_IN[sheet.handLayout.kind];
  const s = handArea(sheet.handLayout, viewportBoxInches(sheet)).s;
  const step = fine ? Math.max(1 / 16, Math.round((pixelIn / s) * 16) / 16) : grid;
  const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
  const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  const ids = picks.map((p) => p.boxId);
  const actions = movers(sheet.handLayout, ids, ids[ids.length - 1]!).flatMap((box): HandGearAction[] => {
    if (box.rack) return dy === 0 ? [] : [{ type: "moveHandBox" as const, sheetId: sheet.id, box: box.id, rack: box.rack.box, u: box.rack.u + (dy < 0 ? 1 : -1) }];
    return [{ type: "moveHandBox" as const, sheetId: sheet.id, box: box.id, xIn: box.xIn + dx, yIn: box.yIn + dy, ...(fine ? { step } : {}) }];
  });
  if (actions.length > 0) runHand(actions, "Move boxes", `Moved ${ids.length} boxes`);
  return true;
}

/**
 * Align or Distribute the boxes picked on a layout he draws (box-align.ts):
 * Align to the box picked first, Distribute keeps the outer two; one undo
 * step. Gear in a rack sits by rack unit, and a box held off its place (the
 * plywood's edge, another box) stays where it is, as half a move lines
 * nothing up; Plot says which.
 */
export function alignHandPicks(to: AlignTo): void {
  const picks = handPicks();
  const sheet = handSheetOf(sheetHost.peek()?.document(), picks[0]?.sheetId);
  if (!sheet || picks.length < 2) return;
  const rects = boxRects(sheet.handLayout);
  const boxes = picks.flatMap((p) => {
    const box = findBox(sheet.handLayout, p.boxId);
    const rect = rects.get(p.boxId);
    return box && rect ? [{ box, key: box.id, x: rect.x, y: rect.y, w: rect.w, h: rect.h }] : [];
  });
  const shifts = primaryShifts(boxes, to);
  const view = viewportBoxInches(sheet);
  const round = (v: number): number => Math.round(v * 16) / 16;
  let layout = sheet.handLayout;
  const actions: HandGearAction[] = [];
  const racked: string[] = [];
  const stuck: string[] = [];
  for (const { box, x, y } of boxes) {
    const shift = shifts.get(box.id);
    if (!shift) continue;
    const name = box.tag || "A box";
    if (box.rack) {
      racked.push(name);
      continue;
    }
    const want = { x: round(x + shift.dx), y: round(y + shift.dy) };
    const now = findBox(layout, box.id)!;
    const moved = movedLayout(layout, view, now, want.x, want.y, undefined, 1 / 16);
    if (moved.at.rack || Math.abs(moved.at.xIn - want.x) > 1 / 32 || Math.abs(moved.at.yIn - want.y) > 1 / 32) {
      stuck.push(name);
      continue;
    }
    layout = moved.layout;
    actions.push({ type: "moveHandBox", sheetId: sheet.id, box: box.id, xIn: want.x, yIn: want.y, step: 1 / 16 });
  }
  const label = ALIGN_ROW.find(([key]) => key === to)?.[1] ?? "Align";
  if (actions.length > 0) runHand(actions, label, "");
  const why = [
    racked.length > 0 ? `${racked.join(", ")} ${racked.length === 1 ? "stays" : "stay"} put: rack gear sits by rack unit.` : "",
    stuck.length > 0 ? `${stuck.join(", ")} ${stuck.length === 1 ? "stays" : "stay"} put: something is in the way.` : "",
  ].filter(Boolean).join(" ");
  if (why) sheetHost.peek()?.say(why);
}

/** Ctrl+A on a layout he draws: every box on it (Visio: "Select all"). */
export function pickAllBoxes(): boolean {
  const host = sheetHost.peek();
  const sheet = handSheetOf(host?.document(), host?.current());
  if (!sheet || sheet.handLayout.boxes.length === 0) return false;
  setHandPicks(sheet.id, sheet.handLayout.boxes.map((b) => b.id), true);
  return true;
}

/** A press on the layout's empty paper: Visio's area select; a click lets go and picks the frame, as before. */
export function startHandArea(event: PointerEvent): boolean {
  const paper = paperPressOn(event, "svg[data-hand-sheet]");
  if (!paper) return false;
  event.stopPropagation();
  event.preventDefault();
  const { svg, sheetId } = paper;
  setCancelDrag(startAreaSelect(event, {
    area: (rect, adding) => {
      const inside = [...svg.querySelectorAll<SVGRectElement>("[data-hand-box]")].filter((hit) => insideArea(hit, rect)).map((hit) => hit.dataset.handBox ?? "");
      const had = adding ? handPicks().filter((p) => p.sheetId === sheetId).map((p) => p.boxId) : [];
      setHandPicks(sheetId, [...had, ...inside], true);
    },
    click: () => {
      setHandPick(null);
      if (sheetHost.peek()?.document()?.selection.kind !== "none") panelAction.peek()?.({ type: "clearSelection" }, "");
      pickFrame(sheetId);
    },
    ended: () => setCancelDrag(null),
  }));
  return true;
}
