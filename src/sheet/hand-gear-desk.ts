import { typedKey } from "../shell/keyboards.ts";
import { isReadOnlyTab } from "../shell/read-only.ts";
import { offerFirstPick } from "./first-pick.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { boxPart, boxRects, dragStepIn, findBox, GRID_IN, handArea, type HandBox, type HandLayout } from "../document/hand-gear.ts";
import { movedLayout } from "../document/hand-gear-actions.ts";
import { handSheetItem } from "../document/hand-gear-draw.ts";
import { settle, type Landing } from "../document/hand-gear-snap.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import type { HandPart } from "../document/hand-parts.ts";
import { sheetHost } from "./sheet-manage.ts";
import { deletePicked, duplicatePicked, handPick, handPicks, setHandPicks, handSheetOf, runHand, setHandPick, syncHandCard } from "./hand-gear-pick.ts";
import { editTagInPlace, startsTyping } from "./hand-gear-text.ts";
import { hitsSvg } from "./hand-gear-view.ts";
import { nudgeGroup, pickAllBoxes, startGroupDrag, startHandArea } from "./hand-gear-group.ts";
import { isCopyEvent, watchCopyKey } from "./copy-drag.ts";
import { handCopyAt, type HandCopy } from "./hand-gear-copy.ts";
import { screenMatrix } from "./screen-matrix.ts";
import { pressesButton } from "../shell/own-keys.ts";

/**
 * Pick, drag and delete boxes on a layout he draws himself (BUILD-PLAN
 * slice 18). A press on a box picks it; a drag shows where it will land
 * (a rack's U rows, or the grid) and drops it there as one undo step;
 * Delete removes the picked box; the arrows nudge it a grid step, or a
 * rack row up or down. Bound once, on the window, so every repaint keeps it.
 */

const SLOP_PX = 4;
const SVG_NS = "http://www.w3.org/2000/svg";

type Sheetish = NonNullable<ReturnType<typeof handSheetOf>>;

/** A client point in the hand sheet's Viewport inches. */
export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } | null {
  const ctm = screenMatrix(svg);
  if (!ctm) return null;
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

/** Where a part lands with its top-left at a Viewport point, and the words to say if it did not land there. */
export function landingAt(sheet: Sheetish, part: HandPart, vx: number, vy: number, ignore?: string, step?: number): { real: { x: number; y: number }; at: Landing } {
  const area = handArea(sheet.handLayout, viewportBoxInches(sheet));
  const real = { x: (vx - area.x) / area.s, y: (vy - area.y) / area.s };
  return { real, at: settle(sheet.handLayout, part, viewportBoxInches(sheet), real.x, real.y, ignore, undefined, step) };
}

/** The step for a drag on this layout as it shows now. */
export function dragStepFor(svg: SVGSVGElement, sheet: Sheetish): number {
  const perPx = inchesPerPixel(svg);
  const s = handArea(sheet.handLayout, viewportBoxInches(sheet)).s;
  return dragStepIn(GRID_IN[sheet.handLayout.kind], perPx > 0 ? s / perPx : 0);
}

/** The landing as a rect in Viewport inches, for the preview. */
export function landingRect(sheet: Sheetish, part: HandPart, at: Landing): { x: number; y: number; w: number; h: number } {
  const area = handArea(sheet.handLayout, viewportBoxInches(sheet));
  let rect = { x: at.xIn, y: at.yIn, w: part.size.w, h: part.size.h };
  if (at.rack) {
    const probe: HandBox = { id: "#probe", tag: "", part: { id: part.id }, xIn: 0, yIn: 0, rack: at.rack };
    const layout: HandLayout = { ...sheet.handLayout, boxes: [...sheet.handLayout.boxes, part.typed ? { ...probe, part: { partNumber: part.partNumber, units: part.units } } : probe] };
    rect = boxRects(layout).get("#probe") ?? rect;
  }
  return { x: area.x + rect.x * area.s, y: area.y + rect.y * area.s, w: rect.w * area.s, h: rect.h * area.s };
}

export function showGhost(svg: SVGSVGElement, rect: { x: number; y: number; w: number; h: number } | null): void {
  let ghost = svg.querySelector<SVGRectElement>("[data-hand-ghost]");
  if (!rect) { ghost?.remove(); return; }
  if (!ghost) {
    ghost = document.createElementNS(SVG_NS, "rect");
    ghost.setAttribute("class", "hand-ghost");
    ghost.dataset.handGhost = "";
    svg.append(ghost);
  }
  ghost.setAttribute("x", String(rect.x));
  ghost.setAttribute("y", String(rect.y));
  ghost.setAttribute("width", String(rect.w));
  ghost.setAttribute("height", String(rect.h));
}

/** What a drop said: where it went, in a few words. */
export function landedWords(sheet: Sheetish, label: string, at: Landing): string {
  if (at.said) return at.said;
  if (!at.rack) return `Moved ${label}`;
  const rack = sheet.handLayout.boxes.find((one) => one.id === at.rack!.box);
  return `${label} sits in ${rack?.tag || "the rack"} at U${at.rack.u}`;
}

/** The camera's paper inches per screen pixel on a hand sheet, for Shift+arrow's one-pixel nudge. */
function inchesPerPixel(svg: SVGSVGElement): number {
  const a = svgPoint(svg, 0, 0), b = svgPoint(svg, 1, 0);
  return a && b ? Math.abs(b.x - a.x) : 0;
}

/**
 * Paint the drawing and its hit boxes from a layout he has not dropped yet,
 * so the box he drags is the box itself, drawn where the drop leaves it
 * (draw.io moves the cells live, `maxLivePreview`; Visio moves the shape).
 * Null paints the job's own layout back.
 */
export function paintLive(svg: SVGSVGElement, sheet: Sheetish, layout: HandLayout | null, dragging: string | null): void {
  const live = layout ? { ...sheet, handLayout: layout } : sheet;
  const item = handSheetItem(live, viewportBoxInches(live));
  const art = svg.querySelector("g.ds-generated");
  if (art && item) art.outerHTML = generatedColumnSvg(item);
  const hits = svg.querySelector(".hand-hits");
  if (hits) hits.innerHTML = hitsSvg(live);
  if (dragging) svg.querySelector(`[data-hand-box="${CSS.escape(dragging)}"]`)?.classList.add("is-dragging");
}

/** The drag under way, so Esc can call it off (Visio and draw.io: Esc during a drag puts the shape back). */
let cancelDrag: (() => void) | null = null;
/** A group drag or an area select under way, so Esc can call it off. */
export function setCancelDrag(cancel: (() => void) | null): void {
  cancelDrag = cancel;
}

/** How a drag started: with Ctrl/Cmd held it copies; a press that never travels runs `click` instead of picking the box. */
export type DragStart = { readonly copy?: boolean; readonly click?: () => void };

/** Outline the copies under a copy drag, as the dragged box wears its outline. */
export function markDragging(svg: SVGSVGElement, ids: readonly string[]): void {
  ids.forEach((id) => svg.querySelector(`[data-hand-box="${CSS.escape(id)}"]`)?.classList.add("is-dragging"));
}

function startDrag(event: PointerEvent, svg: SVGSVGElement, hit: SVGRectElement, how: DragStart = {}): void {
  const host = sheetHost.peek();
  const sheet = handSheetOf(host?.document(), svg.dataset.handSheet);
  const box = sheet ? findBox(sheet.handLayout, hit.dataset.handBox ?? "") : undefined;
  const part = box ? boxPart(box) : undefined;
  const start = svgPoint(svg, event.clientX, event.clientY);
  if (!sheet || !box || !part || !start) return;
  // A click on the box takes the keys back from the card, so Delete and the arrows reach the box.
  if (document.activeElement instanceof HTMLElement && document.activeElement.closest("[data-hand-card]")) document.activeElement.blur();
  const from = { x: Number(hit.getAttribute("x")), y: Number(hit.getAttribute("y")) };
  const sx = event.clientX, sy = event.clientY;
  let dragging = false;
  let last: { real: { x: number; y: number }; at: Landing } | null = null;
  let shown: string | null = null;
  let frame = 0;
  let pending: { vx: number; vy: number } | null = null;
  let seen: { vx: number; vy: number } | null = null;
  let copied: HandCopy | null = null;
  const scale = handArea(sheet.handLayout, viewportBoxInches(sheet)).s;
  const step = dragStepFor(svg, sheet);
  // Ctrl/Cmd pressed or let go mid-drag swaps copy and move at once (draw.io's key handler).
  const keys = watchCopyKey(Boolean(how.copy), () => {
    shown = null;
    if (dragging && seen) { pending = seen; if (!frame) frame = requestAnimationFrame(paint); }
  });
  const paint = (): void => {
    frame = 0;
    if (!pending) return;
    const { vx, vy } = pending;
    pending = null;
    if (keys.copy()) {
      // The box stays home; its copy is drawn where the drop puts it.
      copied = handCopyAt(sheet, [box.id], (vx - from.x) / scale, (vy - from.y) / scale) ?? copied;
      const key = `copy:${JSON.stringify(copied?.layout.boxes.filter((b) => copied!.ids.includes(b.id)))}`;
      if (!copied || key === shown) return;
      shown = key;
      paintLive(svg, sheet, copied.layout, null);
      markDragging(svg, copied.ids);
      return;
    }
    last = landingAt(sheet, part, vx, vy, box.id, step);
    const moved = movedLayout(sheet.handLayout, viewportBoxInches(sheet), box, last.real.x, last.real.y, undefined, step);
    const key = JSON.stringify(moved.layout.boxes.find((b) => b.id === box.id));
    if (key === shown) return;
    shown = key;
    paintLive(svg, sheet, moved.layout, box.id);
  };
  const move = (e: PointerEvent): void => {
    if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    // The card shuts as the drag starts, as a group's does, so it never covers the box or its copy on the way.
    if (!dragging) setHandPick({ sheetId: sheet.id, boxId: box.id }, false);
    dragging = true;
    const p = svgPoint(svg, e.clientX, e.clientY);
    if (!p) return;
    let dx = p.x - start.x, dy = p.y - start.y;
    // Shift holds the move to one axis, the longer one (Visio "hold down SHIFT while you drag"; draw.io isConstrainedEvent).
    if (e.shiftKey) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    pending = { vx: from.x + dx, vy: from.y + dy };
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
    cancelDrag = null;
    showGhost(svg, null);
  };
  const putBack = (): void => {
    stop();
    if (shown !== null) paintLive(svg, sheet, null, null);
    setHandPick({ sheetId: sheet.id, boxId: box.id }, false);
  };
  const done = (e: PointerEvent): void => {
    // The keys at the release decide copy or move (draw.io reads them on mouse up).
    if (e.type !== "pointercancel") keys.see(e);
    if (pending) paint();
    const copy = keys.copy();
    stop();
    if (!dragging) {
      if (how.click) how.click();
      else setHandPick({ sheetId: sheet.id, boxId: box.id });
      return;
    }
    if (e.type === "pointercancel") { putBack(); return; }
    if (copy) {
      if (!copied) { putBack(); return; }
      // One undo step; the copy is left picked, as draw.io picks its clones.
      const ok = runHand(copied.actions, "Copy a box", `Copied ${box.tag || part.label}. Ctrl+Z takes it off.`);
      if (ok) setHandPicks(sheet.id, copied.ids, false);
      else putBack();
      return;
    }
    if (!last) { putBack(); return; }
    // Moved, it stays picked for the arrows and Delete, but its card stays shut: it came up
    // over the boxes beside it after every drag (riser walk, 2026-10-21). A click opens it.
    setHandPick({ sheetId: sheet.id, boxId: box.id }, false);
    const ok = runHand([{ type: "moveHandBox", sheetId: sheet.id, box: box.id, xIn: last.real.x, yIn: last.real.y, step }], "Move a box", landedWords(sheet, box.tag || part.label, last.at));
    if (!ok) putBack();
  };
  cancelDrag = putBack;
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", done, true);
  window.addEventListener("pointercancel", done, true);
}

const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

function nudge(key: string, fine: boolean): boolean {
  const pick = handPick();
  const host = sheetHost.peek();
  const sheet = handSheetOf(host?.document(), pick?.sheetId);
  const box = sheet && pick ? findBox(sheet.handLayout, pick.boxId) : undefined;
  if (!sheet || !box || host?.current() !== sheet.id) return false;
  const label = box.tag || boxPart(box)?.label || "the box";
  if (box.rack) {
    if (key !== "ArrowUp" && key !== "ArrowDown") return false;
    const u = box.rack.u + (key === "ArrowUp" ? 1 : -1);
    runHand([{ type: "moveHandBox", sheetId: sheet.id, box: box.id, rack: box.rack.box, u }], "Move a box", `${label} sits at U${u}`);
    return true;
  }
  // Arrows nudge a grid step, Shift+arrow one screen pixel (Visio: "hold down SHIFT while pressing an arrow key").
  const grid = GRID_IN[sheet.handLayout.kind];
  const svg = document.querySelector<SVGSVGElement>(`svg[data-hand-sheet="${CSS.escape(sheet.id)}"]`);
  const pixel = fine && svg ? inchesPerPixel(svg) / handArea(sheet.handLayout, viewportBoxInches(sheet)).s : 0;
  // On sixteenths, so a nudged box never sits at 50.2239 in.
  const step = fine ? Math.max(1 / 16, Math.round(pixel * 16) / 16) : grid;
  const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
  const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  runHand([{ type: "moveHandBox", sheetId: sheet.id, box: box.id, xIn: box.xIn + dx, yIn: box.yIn + dy, ...(fine ? { step } : {}) }], "Move a box", `Moved ${label}`);
  return true;
}

/**
 * Visio's Tab and Shift+Tab, "Move from shape to shape on the drawing page" (Microsoft, "Keyboard
 * shortcuts for Visio"): the pick goes to the next box on the layout, or the one before, round the end.
 * The card stays shut, as after a drag, so it never covers the box the pick lands on next.
 */
function pickNext(pick: { sheetId: string; boxId: string }, back: boolean): boolean {
  const svg = document.querySelector<SVGSVGElement>(`[data-desk] svg[data-hand-sheet="${CSS.escape(pick.sheetId)}"]`);
  const ids = svg ? [...svg.querySelectorAll<SVGRectElement>("[data-hand-box]")].map((hit) => hit.dataset.handBox ?? "").filter(Boolean) : [];
  const at = ids.indexOf(pick.boxId);
  if (at < 0) return false;
  setHandPick({ sheetId: pick.sheetId, boxId: ids[(at + (back ? ids.length - 1 : 1)) % ids.length]! }, false);
  return true;
}

/** The box under a point, unless his own Shapes, Notes or Markers sit over it (they keep the press). */
function boxUnder(x: number, y: number): SVGRectElement | null {
  for (const node of document.elementsFromPoint(x, y)) {
    if (node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id], [data-hand-card]")) return null;
    if (node instanceof SVGRectElement && node.matches("[data-hand-box]")) return node;
  }
  return null;
}

offerFirstPick((back) => {
  const svg = document.querySelector<SVGSVGElement>("[data-desk] svg[data-hand-sheet]");
  if (!svg || handPicks().length > 0) return false;
  const ids = [...svg.querySelectorAll<SVGRectElement>("[data-hand-box]")].map((hit) => hit.dataset.handBox ?? "").filter(Boolean);
  if (ids.length === 0) return false;
  setHandPick({ sheetId: svg.dataset.handSheet ?? "", boxId: ids[back ? ids.length - 1 : 0]! }, false);
  return true;
});

export function bindHandGearDesk(): void {
  window.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || event.button !== 0) return;
    const under = target.closest("[data-hand-box]") ? null : boxUnder(event.clientX, event.clientY);
    const svg = (under ?? target).closest<SVGSVGElement>("svg[data-hand-sheet]");
    const hit = target.closest<SVGRectElement>("[data-hand-box]") ?? (target.closest("[data-desk]") ? under : null);
    if (svg && hit) {
      event.stopPropagation();
      event.preventDefault();
      const sheetId = svg.dataset.handSheet ?? "", id = hit.dataset.handBox ?? "";
      const ids = handPicks().filter((one) => one.sheetId === sheetId).map((one) => one.boxId);
      // Shift adds the box to the pick or takes it out (Visio: "press and hold Shift or Ctrl and select").
      if (event.shiftKey) {
        const next = ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id];
        setHandPicks(sheetId, next, true);
        return;
      }
      // Ctrl (Cmd on a Mac) still adds the box to the pick, at once, as draw.io does. A drag from
      // there copies the whole pick; a click on a box already picked takes it out, on the release,
      // so a copy drag never drops the box it started on (draw.io's delayed selection).
      if (isReadOnlyTab()) {
        // Only looking: a press picks the box, and nothing moves or copies.
        setHandPicks(sheetId, isCopyEvent(event) ? (ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id]) : [id], true);
        return;
      }
      if (isCopyEvent(event)) {
        const had = ids.includes(id);
        const next = had ? ids : [...ids, id];
        if (!had) setHandPicks(sheetId, next, true);
        const click = had ? () => setHandPicks(sheetId, ids.filter((one) => one !== id), true) : () => undefined;
        if (next.length > 1) startGroupDrag(event, svg, id, next, { copy: true, click });
        else startDrag(event, svg, hit, { copy: true, click });
        return;
      }
      // A press on a box of a group pick drags the group; anywhere else, that box alone.
      if (ids.length > 1 && ids.includes(id)) startGroupDrag(event, svg, id, ids);
      else startDrag(event, svg, hit);
      return;
    }
    if (startHandArea(event)) return;
    // A press anywhere else but the card lets go of the pick.
    if (handPick() && !target.closest("[data-hand-card], .canvas-menu")) setHandPick(null);
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cancelDrag) { cancelDrag(); event.preventDefault(); event.stopPropagation(); return; }
    if (typing(event.target) || event.altKey || pressesButton(event)) return;
    // Ctrl+A on a layout he draws picks every box on it (Visio: "Select all").
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "a" && document.querySelector("[data-desk]")?.getAttribute("data-focus") === "sheet") {
      if (pickAllBoxes()) { event.preventDefault(); event.stopImmediatePropagation(); }
      return;
    }
    const pick = handPick();
    if (!pick) return;
    const several = handPicks().length > 1;
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "d") {
      if (duplicatePicked()) { event.preventDefault(); event.stopImmediatePropagation(); }
      return;
    }
    if (event.ctrlKey || event.metaKey) return;
    let done = false;
    if (event.key === "Delete" || event.key === "Backspace") { deletePicked(); done = true; }
    else if (event.key === "Escape") { setHandPick(null); done = true; }
    else if (event.key.startsWith("Arrow")) {
      const svg = document.querySelector<SVGSVGElement>(`svg[data-hand-sheet="${CSS.escape(pick.sheetId)}"]`);
      done = several ? nudgeGroup(event.key, event.shiftKey, svg ? inchesPerPixel(svg) : 0) : nudge(event.key, event.shiftKey);
    }
    else if (several) done = false;
    else if (event.key === "Tab") done = pickNext(pick, event.shiftKey);
    // F2 or Enter (Plot's Edit text keys, keymap.ts) edits the picked box's tag; typing a letter starts a new one (Visio: "When a shape is selected and you start typing").
    else if (event.key === "F2" || event.key === "Enter") done = editTagInPlace(pick);
    else if (startsTyping(event)) done = editTagInPlace(pick, typedKey(event));
    if (done) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  // A double-click on a box edits its tag where it sits (Visio: "double-click the shape that you want to edit").
  window.addEventListener("dblclick", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const hit = target?.closest<SVGRectElement>("[data-hand-box]") ?? (target?.closest("[data-desk]") ? boxUnder(event.clientX, event.clientY) : null);
    const svg = hit?.closest<SVGSVGElement>("svg[data-hand-sheet]");
    if (!hit || !svg) return;
    event.preventDefault();
    event.stopPropagation();
    editTagInPlace({ sheetId: svg.dataset.handSheet ?? "", boxId: hit.dataset.handBox ?? "" });
  }, true);
  // The card follows its box across repaints, and goes when the box or its Sheet leaves the desk.
  new MutationObserver(() => { if (handPick()) requestAnimationFrame(syncHandCard); }).observe(document.body, { childList: true, subtree: true });
}
