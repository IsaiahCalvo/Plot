import { viewportBoxInches } from "../document/sheet.ts";
import { boxPart, boxRects, findBox, handArea, type HandBox, type HandLayout } from "../document/hand-gear.ts";
import { settle, type Landing } from "../document/hand-gear-snap.ts";
import type { HandPart } from "../document/hand-parts.ts";
import { sheetHost } from "./sheet-manage.ts";
import { deletePicked, handPick, handSheetOf, runHand, setHandPick, syncHandCard } from "./hand-gear-pick.ts";

/**
 * Pick, drag and delete boxes on a layout he draws himself (BUILD-PLAN
 * slice 18). A press on a box picks it; a drag shows where it will land
 * (a rack's U rows, or the grid) and drops it there as one undo step;
 * Delete removes the picked box; the arrows nudge it a grid step, or a
 * rack row up or down. Bound once, on the window, so every repaint keeps it.
 */

const SLOP_PX = 3;
const SVG_NS = "http://www.w3.org/2000/svg";

type Sheetish = NonNullable<ReturnType<typeof handSheetOf>>;

/** A client point in the hand sheet's Viewport inches. */
export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

/** Where a part lands with its top-left at a Viewport point, and the words to say if it did not land there. */
export function landingAt(sheet: Sheetish, part: HandPart, vx: number, vy: number, ignore?: string): { real: { x: number; y: number }; at: Landing } {
  const area = handArea(sheet.handLayout, viewportBoxInches(sheet));
  const real = { x: (vx - area.x) / area.s, y: (vy - area.y) / area.s };
  return { real, at: settle(sheet.handLayout, part, viewportBoxInches(sheet), real.x, real.y, ignore) };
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

function startDrag(event: PointerEvent, svg: SVGSVGElement, hit: SVGRectElement): void {
  const host = sheetHost.peek();
  const sheet = handSheetOf(host?.document(), svg.dataset.handSheet);
  const box = sheet ? findBox(sheet.handLayout, hit.dataset.handBox ?? "") : undefined;
  const part = box ? boxPart(box) : undefined;
  const start = svgPoint(svg, event.clientX, event.clientY);
  if (!sheet || !box || !part || !start) return;
  const from = { x: Number(hit.getAttribute("x")), y: Number(hit.getAttribute("y")) };
  const sx = event.clientX, sy = event.clientY;
  let dragging = false;
  let last: { real: { x: number; y: number }; at: Landing } | null = null;
  const move = (e: PointerEvent): void => {
    if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    dragging = true;
    const p = svgPoint(svg, e.clientX, e.clientY);
    if (!p) return;
    const vx = from.x + p.x - start.x, vy = from.y + p.y - start.y;
    hit.setAttribute("x", String(vx));
    hit.setAttribute("y", String(vy));
    hit.classList.add("is-dragging");
    last = landingAt(sheet, part, vx, vy, box.id);
    showGhost(svg, landingRect(sheet, part, last.at));
  };
  const done = (e: PointerEvent): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", done, true);
    window.removeEventListener("pointercancel", done, true);
    showGhost(svg, null);
    hit.classList.remove("is-dragging");
    if (!dragging || e.type === "pointercancel" || !last) {
      if (!dragging) setHandPick({ sheetId: sheet.id, boxId: box.id });
      else { hit.setAttribute("x", String(from.x)); hit.setAttribute("y", String(from.y)); }
      return;
    }
    setHandPick({ sheetId: sheet.id, boxId: box.id });
    const ok = runHand([{ type: "moveHandBox", sheetId: sheet.id, box: box.id, xIn: last.real.x, yIn: last.real.y }], "Move a box", landedWords(sheet, box.tag || part.label, last.at));
    if (!ok) { hit.setAttribute("x", String(from.x)); hit.setAttribute("y", String(from.y)); }
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", done, true);
  window.addEventListener("pointercancel", done, true);
}

const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

function nudge(key: string, big: boolean): boolean {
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
  const step = (sheet.handLayout.kind === "wall" ? 2 : 0.5) * (big ? 6 : 1);
  const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
  const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  runHand([{ type: "moveHandBox", sheetId: sheet.id, box: box.id, xIn: box.xIn + dx, yIn: box.yIn + dy }], "Move a box", `Moved ${label}`);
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
      startDrag(event, svg, hit);
      return;
    }
    // A press anywhere else but the card lets go of the pick.
    if (handPick() && !target.closest("[data-hand-card]")) setHandPick(null);
  }, true);
  window.addEventListener("keydown", (event) => {
    if (!handPick() || typing(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
    let done = false;
    if (event.key === "Delete" || event.key === "Backspace") { deletePicked(); done = true; }
    else if (event.key === "Escape") { setHandPick(null); done = true; }
    else if (event.key.startsWith("Arrow")) done = nudge(event.key, event.shiftKey);
    if (done) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  // The card follows its box across repaints, and goes when the box or its Sheet leaves the desk.
  new MutationObserver(() => { if (handPick()) requestAnimationFrame(syncHandCard); }).observe(document.body, { childList: true, subtree: true });
}
