import { isReadOnlyTab } from "../shell/read-only.ts";
import { bindRiserGlide } from "./riser-glide.ts";
import { offerFirstPick } from "./first-pick.ts";
import { applyClosetAction } from "../document/closet-apply.ts";
import type { ClosetAction } from "../document/closet-actions.ts";
import { nudgeDelta } from "../document/drawing-geometry.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { RISER_MOVE_MAX_IN, riserClosetPlaces, riserLabelOffsets, riserLabelWords, type LabelOffset } from "../document/overrides.ts";
import { drawSource } from "../document/recipes/page-state.ts";
import { riserItemsForSheet } from "../document/riser/riser-sheets.ts";
import { findSheet } from "../document/sheet.ts";
import { findCloset, closetLabelIn, closetPlanOf, sameBuilding } from "../document/closets.ts";
import { applyAction, type PlotDocument } from "../document/model.ts";
import { backboneText } from "../document/riser/riser-draw-backbones.ts";
import { buildRiserModel, type RiserGroup } from "../document/riser/riser-model.ts";
import { floorName, tagRange } from "../document/riser/riser-words.ts";
import { drawingNumber } from "../document/sheet.ts";
import { openLeftPanel } from "../shell/chrome-state.ts";
import { camera, repaintApp } from "../shell/contracts.ts";
import { burstAction, panelAction } from "../shell/selection-panel.ts";
import { pickDevices, pickedDeviceIds, pickSent, withPicked, type PickSent } from "../shell/show-on.ts";
import { selection } from "../shell/contracts.ts";
import { paperPressOn, startAreaSelect } from "./area-select.ts";
import { editHost } from "./edit-spec.ts";
import { openClosetCard } from "./closet-card.ts";
import { riserShapePick, setRiserShapePick, shapePickNode } from "./riser-shape-pick.ts";
import { alsoPickedGroups, setAlsoPicked } from "./riser-also-pick.ts";
import { sheetHost } from "./sheet-manage.ts";
import { clearFramePick, pickFrameAt } from "./frame-pick.ts";
import { labelBoxes, renderRiserSheetSvg, riserGroupSvg, type LabelBox } from "./riser-sheet-view.ts";
import { commitTextEditor, isEditingText, openTextEditor } from "./text-edit.ts";
import { riserAlignMoves, type LabelMove } from "./riser-align.ts";
import type { AlignTo } from "../document/edit-arrange.ts";
import { bindDiagramPage } from "./diagram-page.ts";
import { writeSheetCss } from "./write-sheet-css.ts";
import { screenMatrix } from "./screen-matrix.ts";

/**
 * Every riser line traces back to real cables. Hover lights the whole run;
 * a click picks its Devices and says what it carries and where; a double-click on a group's line opens
 * its plan Sheet with those Devices selected, on its words types over them in place (Visio), and on a
 * Closet or backbone opens the Closets panel.
 */

let current: PlotDocument | null = null;

export function rememberRiserDocument(document: PlotDocument): void {
  current = document;
}

const ATTRS = ["data-riser-group", "data-riser-backbone", "data-riser-closet"] as const;
const TRACED = ".riser-sheet [data-riser-group], .riser-sheet [data-riser-backbone], .riser-sheet [data-riser-closet], .riser-sheet [data-open-closet]";

function traced(target: EventTarget | null): { attr: (typeof ATTRS)[number]; value: string } | null {
  const el = target instanceof Element ? target.closest(TRACED) : null;
  if (!el) return null;
  // A closet's box stands for the closet, as its words do.
  const box = el.getAttribute("data-open-closet");
  if (box !== null && !el.hasAttribute("data-riser-closet")) return { attr: "data-riser-closet", value: box };
  const attr = ATTRS.find((name) => el.hasAttribute(name))!;
  return { attr, value: el.getAttribute(attr) ?? "" };
}

function light(hit: { attr: string; value: string } | null): void {
  document.querySelectorAll(".riser-sheet .is-traced").forEach((el) => el.classList.remove("is-traced"));
  if (!hit) return;
  document.querySelectorAll(`.riser-sheet [${hit.attr}="${CSS.escape(hit.value)}"]`).forEach((el) => el.classList.add("is-traced"));
}

function groupOf(key: string): RiserGroup | undefined {
  return current ? buildRiserModel(current).groups.find((group) => group.key === key) : undefined;
}

/** "C-2-01 thru C-2-04: (4) A1 to IDF 2 (2-10), on B02." */
export function describeTrace(document: PlotDocument, attr: string, value: string): string {
  const plan = closetPlanOf(document);
  if (attr === "data-riser-group") {
    const group = buildRiserModel(document).groups.find((item) => item.key === value);
    if (!group) return "";
    const devices = document.devices.filter((device) => group.deviceIds.includes(device.id));
    const closet = findCloset(plan, group.closetId);
    const sheets = [...new Set(devices.flatMap((device) => (device.placement.kind === "placed" ? [drawingNumber(device.placement.sheetId)] : [])))];
    return `${tagRange(devices)}: ${group.missing ? "no cable set" : group.cableText} to ${closet ? closetLabelIn(closet, plan.closets) : "its closet"}${sheets.length ? `, on ${sheets.join(", ")}` : ""}`;
  }
  if (attr === "data-riser-backbone") {
    // A wireless link is found from the radios, not stored: its words say so, and there is nothing to edit.
    const backbone = plan.backbones.find((item) => item.id === value) ?? buildRiserModel(document).backbones.find((item) => item.id === value);
    const from = backbone && findCloset(plan, backbone.fromClosetId);
    const to = backbone && findCloset(plan, backbone.toClosetId);
    if (backbone?.wireless && from && to) return `${closetLabelIn(from, plan.closets)} to ${closetLabelIn(to, plan.closets)}: ${backboneText(backbone, document)}. Plot draws it from the point-to-point radios homed to each closet.`;
    if (backbone?.rs485 && from && to) return `${closetLabelIn(from, plan.closets)} to ${closetLabelIn(to, plan.closets)}: ${backboneText(backbone, document)}. Plot draws it from the subpanel ACP's Panel field, which names its controller.`;
    return backbone && from && to ? `${closetLabelIn(from, plan.closets)} to ${closetLabelIn(to, plan.closets)}: ${backboneText(backbone, document)}. Double-click to edit it.` : "";
  }
  const closet = findCloset(plan, value);
  return closet ? `${closetLabelIn(closet, plan.closets)}. Double-click to edit it. Drag it to move it.` : "";
}

/**
 * Dragging a group's label moves it on the riser (one undo step), so he can
 * clear a crowded spot. Visio and draw.io keep a connector glued while its
 * shape moves, so the branch, its slash and its leader are redrawn under the
 * pointer each frame, from the same code that draws the page: letting go
 * changes nothing on screen. As in maxGraph's `SelectionHandler`:
 * - the label snaps to line up with another label's edge, or back home, with
 *   a guide line drawn while it holds (`Guide`, tolerance half a grid step);
 * - Shift keeps the move level or plumb (`isConstrainedEvent`);
 * - Alt turns snapping off (`isGridEnabledEvent`);
 * - Esc puts it back where it was (`escapeHandler`).
 */
type Drag = {
  key: string;
  svg: SVGSVGElement;
  sheetId: string;
  x: number;
  y: number;
  was: LabelOffset;
  home: LabelBox;
  others: LabelBox[];
  at: LabelOffset;
  moved: boolean;
  pointer: number;
  frame: number;
  /** The other picked groups' labels: Visio moves every picked shape "the same distance and direction". */
  mates: { key: string; was: LabelOffset }[];
  /** Another closet's box under the pointer: letting go there sends the Devices to that closet. */
  target: string | null;
};
let drag: Drag | null = null;
/**
 * The groups in the order he picked them. Visio aligns to the primary shape, the one picked
 * first ("Align and position shapes in a diagram"); a box select or Ctrl+A goes in page order.
 */
let pickOrder: string[] = [];
let justDragged = false;
/** The label his last click picked (Visio picks the shape): F2, Enter and the arrows act on it. */
let picked: string | null = null;

/**
 * Visio's click-again pick inside a group ("Group or ungroup shapes in
 * Visio": "select the group, then click the shape you want"). The first click
 * on a riser group picks the whole group, its Devices; a second, separate
 * click picks the part under it: the label's words or the symbol. The group
 * stays picked behind it, drawn faint, as Visio greys the group's box. A part
 * cannot come off on its own, so Delete on a part never deletes the Devices.
 */
type Member = { key: string; part: "label" | "symbol" };
let member: Member | null = null;
let memberSheet: CSSStyleSheet | null = null;

function paintMember(): void {
  if (typeof CSSStyleSheet === "undefined") return;
  if (!memberSheet) {
    try {
      memberSheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, memberSheet];
    } catch {
      return;
    }
  }
  if (!member) {
    writeSheetCss(memberSheet, "");
    return;
  }
  const key = `[data-riser-group="${CSS.escape(member.key)}"]`;
  const label = `${key}[data-riser-label]`;
  const rest = member.part === "label" ? `${key}:not([data-riser-label])` : label;
  const own = member.part === "label" ? label : `${key}:not([data-riser-label])`;
  writeSheetCss(memberSheet, [
    // The rest of the group: faint, the group still picked behind the part.
    `.riser-sheet :is(line, path, ellipse):not(.rs-hit-line)${rest} { stroke: var(--accent-mid) !important; stroke-width: 1px !important; }`,
    `.riser-sheet text${rest} { fill: var(--accent-mid) !important; }`,
    `.riser-sheet rect.rs-label-box${rest} { stroke: none !important; }`,
    // The part: its words' box drawn solid, as Visio draws a subselected shape's box.
    `.riser-sheet rect.rs-label-box${own} { stroke: var(--accent) !important; stroke-width: 1px !important; stroke-dasharray: none !important; }`,
  ].join("\n"));
}

function setMember(next: Member | null): void {
  if (member?.key === next?.key && member?.part === next?.part) return;
  member = next;
  paintMember();
}

/** The part picked inside the group, if any (generated-shape-menu.ts, walks). */
export function riserMember(): Member | null {
  return member;
}

/** Screen px a label snaps from, as maxGraph's guides take half of draw.io's 10 px grid. */
const SNAP_PX = 5;
/** A typed-slip guard far past any Sheet, not a fence: a label goes wherever he drags it (closet-apply.ts). */
const MAX_IN = RISER_MOVE_MAX_IN;

function inchesPerPx(page: SVGSVGElement): number {
  const svg = page.isConnected ? page : document.querySelector<SVGSVGElement>("svg.riser-sheet") ?? page;
  const m = screenMatrix(svg);
  return m && m.a > 0 ? 1 / m.a : 0;
}

function sheetOf(id: string) {
  return current ? findSheet(current, id) : undefined;
}

/** The label's own box with no offset, and every other label's box where it sits now. */
function boxesFor(key: string, sheetId: string, was: LabelOffset, moving: readonly string[] = []): { home: LabelBox; others: LabelBox[] } | null {
  const sheet = sheetOf(sheetId);
  if (!current || !sheet) return null;
  const boxes = labelBoxes(riserItemsForSheet(current, sheet));
  const mine = boxes.get(key);
  if (!mine) return null;
  const home = { ...mine, x: mine.x - was.dxIn, y: mine.y - was.dyIn };
  // Labels moving with this one are no guide for it.
  return { home, others: [...boxes].filter(([other]) => other !== key && !moving.includes(other)).map(([, box]) => box) };
}

/** The nearest line within reach: how far to shift `edges` to sit on one of `lines`. */
function nearest(edges: readonly number[], lines: readonly number[], reach: number): { shift: number; line: number } | null {
  let best: { shift: number; line: number } | null = null;
  for (const edge of edges) {
    for (const line of lines) {
      const shift = line - edge;
      if (Math.abs(shift) <= reach && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, line };
    }
  }
  return best;
}

function clearGuides(svg: SVGSVGElement): void {
  document.querySelectorAll(".riser-sheet .rs-guide").forEach((el) => el.remove());
}

function drawGuides(page: SVGSVGElement, gx: number | null, gy: number | null): void {
  const svg = page.isConnected ? page : document.querySelector<SVGSVGElement>("svg.riser-sheet");
  if (!svg) return;
  clearGuides(svg);
  const view = svg.viewBox.baseVal;
  const ns = "http://www.w3.org/2000/svg";
  const add = (x1: number, y1: number, x2: number, y2: number): void => {
    const el = document.createElementNS(ns, "line");
    el.setAttribute("class", "rs-guide");
    el.setAttribute("x1", String(x1));
    el.setAttribute("y1", String(y1));
    el.setAttribute("x2", String(x2));
    el.setAttribute("y2", String(y2));
    svg.append(el);
  };
  if (gx !== null) add(gx, 0, gx, view.height);
  if (gy !== null) add(0, gy, view.width, gy);
}

/** Where the label goes for this pointer: constrained with Shift, snapped unless Alt. */
function placeFor(d: Drag, event: PointerEvent): { at: LabelOffset; gx: number | null; gy: number | null } {
  const per = inchesPerPx(d.svg);
  let dx = (event.clientX - d.x) * per;
  let dy = (event.clientY - d.y) * per;
  if (event.shiftKey) {
    if (Math.abs(dx) > Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  let ox = d.was.dxIn + dx;
  let oy = d.was.dyIn + dy;
  let gx: number | null = null;
  let gy: number | null = null;
  if (!event.altKey) {
    const reach = SNAP_PX * per;
    const box = { x: d.home.x + ox, y: d.home.y + oy, w: d.home.w, h: d.home.h };
    // A Shift move stays on its axis: only the free axis snaps.
    if (!(event.shiftKey && dx === 0)) {
      const hit = nearest([box.x, box.x + box.w], [d.home.x, d.home.x + d.home.w, ...d.others.flatMap((o) => [o.x, o.x + o.w])], reach);
      if (hit) {
        ox += hit.shift;
        gx = hit.line;
      }
    }
    if (!(event.shiftKey && dy === 0)) {
      const hit = nearest([box.y, box.y + box.h], [d.home.y, d.home.y + d.home.h, ...d.others.flatMap((o) => [o.y, o.y + o.h])], reach);
      if (hit) {
        oy += hit.shift;
        gy = hit.line;
      }
    }
  }
  const clamp = (v: number): number => Math.max(-MAX_IN, Math.min(MAX_IN, v));
  return { at: { dxIn: clamp(ox), dyIn: clamp(oy) }, gx, gy };
}

/** Redraw one group's lines and words as they would be with this offset: the glued branch follows its label. */
function redrawGroup(page: SVGSVGElement, key: string, sheetId: string, at: LabelOffset): void {
  redrawGroups(page, sheetId, [{ key, ...at }]);
}

/** Redraw several groups at their new offsets, from one preview of the page. */
function redrawGroups(page: SVGSVGElement, sheetId: string, moves: readonly LabelMove[]): void {
  const sheet = sheetOf(sheetId);
  // A repaint mid-drag (the pick above) puts a new riser on the page.
  const svg = page.isConnected ? page : document.querySelector<SVGSVGElement>("svg.riser-sheet");
  if (!svg) return;
  if (!current || !sheet || moves.length === 0) return;
  const preview = applyClosetAction(current, { type: "moveRiserLabels", moves });
  const items = riserItemsForSheet(preview, sheet);
  for (const { key } of moves) {
    const old = [...svg.querySelectorAll(`[data-riser-group="${CSS.escape(key)}"]`)].filter((el) => !el.matches("[data-open-closet]"));
    const first = old[0];
    if (!first) continue;
    const holder = document.createElementNS("http://www.w3.org/2000/svg", "g");
    holder.innerHTML = riserGroupSvg(items, key);
    const fresh = [...holder.childNodes];
    first.before(...fresh);
    old.forEach((el) => el.remove());
    // Keep the hover and pick look on the redrawn run.
    fresh.forEach((el) => el instanceof Element && el.classList.add("is-traced"));
  }
}

/** Where every label of the drag sits for the dragged label's offset `at`. */
function dragMoves(d: Drag, at: LabelOffset): LabelMove[] {
  const dx = at.dxIn - d.was.dxIn;
  const dy = at.dyIn - d.was.dyIn;
  const clamp = (v: number): number => Math.max(-MAX_IN, Math.min(MAX_IN, v));
  return [{ key: d.key, ...at }, ...d.mates.map((m) => ({ key: m.key, dxIn: clamp(m.was.dxIn + dx), dyIn: clamp(m.was.dyIn + dy) }))];
}

/** Every group drawn on the page whose Devices are in the pick, in page order. */
function pickedGroupKeys(svg: SVGSVGElement): string[] {
  return groupKeys(svg).filter((key) => {
    const group = groupOf(key);
    return !!group && pickedNow(group);
  });
}

/** The picked groups, the primary (first picked) first. */
function pickedInOrder(svg: SVGSVGElement): string[] {
  const now = pickedGroupKeys(svg);
  const first = pickOrder.filter((key) => now.includes(key));
  return [...first, ...now.filter((key) => !first.includes(key))];
}

function deskSheetId(svg: Element): string {
  return svg.closest<HTMLElement>("[data-sheet-id]")?.dataset.sheetId ?? document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? "";
}

/** A locked page draws the job as it stood: its labels stay put until he unlocks it. */
function lockedPage(sheetId: string): boolean {
  // The live job: a locked page is drawn from the copy it was locked to, and that copy (the one
  // remembered while drawing) holds no locks, so a locked page's labels still moved and retyped.
  const live = sheetHost.peek()?.document() ?? current;
  const sheet = live ? findSheet(live, sheetId) : undefined;
  return !!live && !!sheet && drawSource(live, sheet).locked;
}

function onLabelDown(event: PointerEvent): void {
  const el = event.target instanceof Element ? event.target.closest<SVGElement>(".riser-sheet [data-riser-label]") : null;
  const svg = el?.closest<SVGSVGElement>("svg.riser-sheet");
  if (!el || !svg || event.button !== 0 || !current || isEditingText() || isReadOnlyTab()) return;
  const key = el.dataset.riserLabel ?? "";
  const sheetId = deskSheetId(svg);
  const offsets = riserLabelOffsets(current);
  const was = offsets[key] ?? { dxIn: 0, dyIn: 0 };
  // A label of one of several picked groups drags them all (Visio). A part picked inside a group moves alone.
  const own = groupOf(key);
  const mateKeys = !member && own && pickedNow(own) ? pickedGroupKeys(svg).filter((other) => other !== key) : [];
  const boxes = boxesFor(key, sheetId, was, mateKeys);
  if (!boxes) return;
  const mates = mateKeys.map((other) => ({ key: other, was: offsets[other] ?? { dxIn: 0, dyIn: 0 } }));
  drag = { key, svg, sheetId, x: event.clientX, y: event.clientY, was, ...boxes, at: was, moved: false, pointer: event.pointerId, frame: 0, mates, target: null };
}

function onLabelMove(event: PointerEvent): void {
  const d = drag;
  if (!d || event.pointerId !== d.pointer) return;
  if (!d.moved && Math.hypot(event.clientX - d.x, event.clientY - d.y) < 4) return;
  event.preventDefault();
  event.stopPropagation();
  if (!d.moved && lockedPage(d.sheetId)) {
    drag = null;
    editHost.peek()?.say("This page is locked. Unlock it in the right panel to move its labels.");
    return;
  }
  d.moved = true;
  document.documentElement.classList.add("is-riser-dragging");
  // Visio picks the shape it drags: the label's Devices become the pick, so it stays picked after the drop.
  const group = groupOf(d.key);
  picked = d.mates.length ? null : d.key;
  if (group && !pickedNow(group)) {
    pickDevices(current!, group.deviceIds, d.sheetId, true);
    pickOrder = [d.key];
  }
  const place = placeFor(d, event);
  d.at = place.at;
  setDropTarget(d, closetUnder(d, event));
  drawGuides(d.svg, d.target ? null : place.gx, d.target ? null : place.gy);
  if (d.frame) return;
  d.frame = requestAnimationFrame(() => {
    d.frame = 0;
    if (drag === d) redrawGroups(d.svg, d.sheetId, dragMoves(d, d.at));
  });
}

/**
 * The closet box under the pointer, when it is not the dragged group's own closet. Visio and draw.io
 * drop a shape into the container it is let go over; on a riser the container is a closet, so a group
 * dropped on another closet's box runs to that closet. Every picked group must come from one closet
 * that differs from the target, or the drop is only a move.
 */
function closetUnder(d: Drag, event: PointerEvent): string | null {
  const svg = d.svg.isConnected ? d.svg : document.querySelector<SVGSVGElement>("svg.riser-sheet");
  if (!svg) return null;
  const hit = [...svg.querySelectorAll<SVGRectElement>("rect.rs-hit[data-open-closet]")].find((rect) => {
    const box = rect.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  });
  const id = hit?.getAttribute("data-open-closet") ?? null;
  if (!id) return null;
  const groups = [d.key, ...d.mates.map((m) => m.key)].map(groupOf);
  if (groups.some((group) => !group || group.closetId === id)) return null;
  return id;
}

function setDropTarget(d: Drag, id: string | null): void {
  if (d.target === id) return;
  d.target = id;
  clearDropMark();
  if (!id || !current) return;
  // On top of everything, as the closet pick's outline is: the box's paper fill would hide a mark under it.
  const svg = d.svg.isConnected ? d.svg : document.querySelector<SVGSVGElement>("svg.riser-sheet");
  const hit = svg?.querySelector<SVGRectElement>(`rect.rs-hit[data-open-closet="${CSS.escape(id)}"]`);
  if (svg && hit) {
    const mark = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    mark.setAttribute("class", "rs-drop");
    for (const name of ["x", "y", "width", "height"] as const) mark.setAttribute(name, hit.getAttribute(name) ?? "0");
    svg.append(mark);
  }
  const closet = findCloset(closetPlanOf(current), id);
  const count = dragDeviceIds(d).length;
  if (closet) editHost.peek()?.say(`Let go to send ${count === 1 ? "this Block" : `these ${count} Blocks`} to ${closetLabelIn(closet, closetPlanOf(current).closets)}. Esc keeps them where they are.`);
}

function clearDropMark(): void {
  document.querySelectorAll(".riser-sheet .rs-drop").forEach((el) => el.remove());
}

function dragDeviceIds(d: Drag): string[] {
  return [...new Set([d.key, ...d.mates.map((m) => m.key)].flatMap((key) => groupOf(key)?.deviceIds ?? []))];
}

function endDrag(d: Drag): void {
  if (d.frame) cancelAnimationFrame(d.frame);
  clearDropMark();
  clearGuides(d.svg);
  document.documentElement.classList.remove("is-riser-dragging");
}

function onLabelUp(event: PointerEvent): void {
  const d = drag;
  if (!d || event.pointerId !== d.pointer) return;
  drag = null;
  endDrag(d);
  if (!d.moved || !current) return;
  event.preventDefault();
  event.stopPropagation();
  justDragged = true;
  if (d.target) {
    // Dropped on another closet: the Devices run there. The label stays where Plot draws it at that closet.
    const ids = dragDeviceIds(d);
    const plan = closetPlanOf(current);
    const closet = findCloset(plan, d.target);
    picked = null;
    redrawGroups(d.svg, d.sheetId, dragMoves(d, d.was));
    panelAction.peek()?.({ type: "setHomeCloset", deviceIds: ids, closetId: d.target }, `Sent ${ids.length === 1 ? "1 Block" : `${ids.length} Blocks`} to ${closet ? closetLabelIn(closet, plan.closets) : "that closet"}`);
    return;
  }
  // The last frame may not have drawn yet: draw it now, so the commit's repaint matches what he sees.
  redrawGroups(d.svg, d.sheetId, dragMoves(d, d.at));
  if (Math.abs(d.at.dxIn - d.was.dxIn) < 0.0005 && Math.abs(d.at.dyIn - d.was.dyIn) < 0.0005) return;
  if (d.mates.length) {
    picked = null;
    panelAction.peek()?.({ type: "moveRiserLabels", moves: dragMoves(d, d.at) }, `Moved ${d.mates.length + 1} labels`);
    return;
  }
  picked = d.key;
  panelAction.peek()?.({ type: "moveRiserLabel", key: d.key, dxIn: d.at.dxIn, dyIn: d.at.dyIn }, "Moved the label");
}

/** Esc while dragging: the label and its branch go back where they were, and nothing is written. */
function cancelDrag(): boolean {
  const d = drag;
  if (!d) return false;
  drag = null;
  endDrag(d);
  if (d.moved) {
    redrawGroups(d.svg, d.sheetId, dragMoves(d, d.was));
    justDragged = true;
  }
  return true;
}

// --- typing over a label (Visio: double-click, F2 or Enter edits a shape's text) -----------------

function labelWordsNow(key: string): string {
  if (!current) return "";
  const own = riserLabelWords(current)[key];
  if (own) return own;
  return [...document.querySelectorAll<SVGTextElement>(`.riser-sheet text[data-riser-label="${CSS.escape(key)}"]`)].map((el) => el.textContent ?? "").join("\n");
}

export function editRiserLabel(key: string): boolean {
  const texts = [...document.querySelectorAll<SVGTextElement>(`.riser-sheet text[data-riser-label="${CSS.escape(key)}"]`)];
  if (!current || texts.length === 0) return false;
  const sheetId = deskSheetId(texts[0]!);
  if (lockedPage(sheetId)) {
    editHost.peek()?.say("This page is locked. Unlock it in the right panel to change its labels.");
    return false;
  }
  const rects = texts.map((el) => el.getBoundingClientRect());
  const left = Math.min(...rects.map((one) => one.left));
  const top = Math.min(...rects.map((one) => one.top));
  const right = Math.max(...rects.map((one) => one.right));
  const bottom = Math.max(...rects.map((one) => one.bottom));
  const fontPx = (bottom - top) / texts.length / 1.25;
  // A label half off the page's left edge types in full where he can see it, from that edge.
  const edge = (texts[0]!.closest("[data-desk]")?.getBoundingClientRect().left ?? 0) + 4;
  const align = texts[0]!.getAttribute("text-anchor") === "end" && left >= edge ? "right" : "left";
  const hide = (on: boolean): void => texts.forEach((el) => (el.style.visibility = on ? "hidden" : ""));
  hide(true);
  picked = key;
  return openTextEditor({
    box: { xIn: 0, yIn: 0, widthIn: 0, heightIn: 0 },
    screen: { left: Math.max(left, edge), top, width: right - left, height: bottom - top, fontPx, align },
    seed: labelWordsNow(key),
    label: "Type the label's words",
    onCommit: (words) => {
      hide(false);
      panelAction.peek()?.({ type: "setRiserLabelWords", key, words }, "Edited the label");
    },
    onCancel: () => hide(false),
  });
}

function onKey(event: KeyboardEvent): void {
  if (event.key === "Escape" && (cancelDrag() || cancelClosetDrag())) {
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  if (!current || isEditingText() || isTextEntryTarget(event.target) || event.altKey) return;
  // The keys are on a button or list outside the page (the right panel, the Delete box): they are its keys.
  // Enter on the panel's Renumber used to open the label's words, and the arrows nudged it behind the box.
  if (event.target instanceof Element && event.target !== document.body && !event.target.closest("[data-desk]")) return;
  // An open shape menu takes the keys: its arrows and Enter used to nudge and retype the label under it.
  if (document.querySelector(".canvas-menu")) return;
  const svg = document.querySelector<SVGSVGElement>("[data-desk] svg.riser-sheet");
  // On a riser the picked Devices sit on a plan Sheet out of sight: the arrows must never move them from here.
  if (svg && nudgeDelta(event.key, event) && pickedDeviceIds(selection.get() ?? current.selection).length > 0 && !picked) {
    event.preventDefault();
    event.stopImmediatePropagation();
    // Several groups picked (Shift+click, a box, Ctrl+A): the arrows nudge every picked label, in one step (Visio).
    if (!member) nudgeAll(svg, nudgeDelta(event.key, event)!);
    return;
  }
  if (member && svg) {
    if (event.key === "Escape") setMember(null);
    // A part cannot come off on its own: Delete on it must never take the group's Devices.
    else if ((event.key === "Delete" || event.key === "Backspace") && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopImmediatePropagation();
      editHost.peek()?.say(member.part === "label" ? "The label stays while its Blocks do. To delete them, click away, then pick the group." : "The symbol stays while its Blocks do. To delete them, click away, then pick the group.");
      return;
    } else if (member.part === "symbol" && nudgeDelta(event.key, event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      editHost.peek()?.say("Plot draws the symbol from the closets. Drag its label to make room.");
      return;
    }
  }
  if (svg && !member && pickedDeviceIds(selection.get() ?? current.selection).length > 0 && pickKeys(event, svg)) return;
  if (svg && shapeKeys(event, svg)) return;
  if (!picked) return;
  const group = groupOf(picked);
  const still = group && pickedNow(group);
  if (!svg || !still || !svg.querySelector(`[data-riser-label="${CSS.escape(picked)}"]`)) {
    picked = null;
    if (svg && nudgeDelta(event.key, event) && pickedDeviceIds(selection.get() ?? current.selection).length > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    return;
  }
  if (event.key === "Tab" && !event.ctrlKey && !event.metaKey) {
    // Visio: "Move from shape to shape on the drawing page", Tab forward and Shift+Tab back
    // (Microsoft, "Keyboard shortcuts for Visio"). Round the end, as on wall layouts.
    const keys = groupKeys(svg);
    const at = keys.indexOf(picked);
    if (at < 0 || keys.length < 2) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    pickGroups([keys[(at + (event.shiftKey ? keys.length - 1 : 1)) % keys.length]!], false);
    return;
  }
  // Visio: Shift+F10 or the menu key opens "the shortcut menu for the selected item" ("Keyboard
  // shortcuts for Visio"). The group's own menu opens at its words, as a right-click there would.
  if ((event.key === "F10" && event.shiftKey && !event.ctrlKey && !event.metaKey) || event.key === "ContextMenu") {
    const words = svg.querySelector<SVGGraphicsElement>(`rect.rs-label-box[data-riser-label="${CSS.escape(picked)}"]`);
    const box = words?.getBoundingClientRect();
    if (!words || !box) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    words.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: box.left + box.width / 2, clientY: box.bottom }));
    return;
  }
  if (event.key === "F2" || (event.key === "Enter" && !event.ctrlKey && !event.metaKey)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    editRiserLabel(picked);
    return;
  }
  // Typing with a group or its label picked types over the words (Visio: "select the shape and start
  // typing"). The editor opens with the words selected and takes this key, so the first letter lands.
  if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && event.key !== " ") {
    event.stopImmediatePropagation();
    if (!editRiserLabel(picked)) event.preventDefault();
    return;
  }
  // Arrows nudge the picked label by Plot's nudge steps (Visio: "Nudge the selected shape").
  const step = nudgeDelta(event.key, event);
  if (!step) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const sheetId = deskSheetId(svg);
  if (lockedPage(sheetId)) {
    editHost.peek()?.say("This page is locked. Unlock it in the right panel to move its labels.");
    return;
  }
  const was = riserLabelOffsets(current)[picked] ?? { dxIn: 0, dyIn: 0 };
  const clamp = (v: number): number => Math.max(-MAX_IN, Math.min(MAX_IN, v));
  // A burst of arrows is one Undo step, as on the plan (Visio's "Undo Nudge"). Each arrow used to be a step.
  burstAction.peek()?.(`nudge:riser-label:${picked}`, { type: "moveRiserLabel", key: picked, dxIn: clamp(was.dxIn + step.dxIn), dyIn: clamp(was.dyIn + step.dyIn) }, "Nudge", "Nudged the label");
}

/**
 * Delete and the copy keys with riser groups picked. Visio's Delete takes the
 * picked shape off the page ("Keyboard shortcuts for Visio": Delete, "delete
 * the selected shapes"); a riser group is its Devices, so Delete asks the
 * selection bar's Delete question (Renumber or Leave a gap). It used to do
 * nothing at all. Copy, Cut and Duplicate cannot make a group: the riser is
 * drawn from the Devices. They said nothing, and the next Paste said
 * "Copy something first".
 */
function pickKeys(event: KeyboardEvent, svg: SVGSVGElement): boolean {
  const mod = event.ctrlKey || event.metaKey;
  // Tab after a box select or Ctrl+A goes on from the last group picked, as Visio's Tab goes from the selection.
  if (event.key === "Tab" && !mod && !picked) {
    const keys = groupKeys(svg);
    const last = [...keys].reverse().find((key) => {
      const group = groupOf(key);
      return group && pickedNow(group);
    });
    if (!last || keys.length < 2) return false;
    const at = keys.indexOf(last);
    event.preventDefault();
    event.stopImmediatePropagation();
    pickGroups([keys[(at + (event.shiftKey ? keys.length - 1 : 1)) % keys.length]!], false);
    return true;
  }
  if ((event.key === "Delete" || event.key === "Backspace") && !mod && !event.shiftKey) {
    event.preventDefault();
    event.stopImmediatePropagation();
    document.querySelector<HTMLButtonElement>("[data-delete-selected]")?.click();
    return true;
  }
  const key = event.key.toLowerCase();
  if (mod && !event.shiftKey && (key === "c" || key === "x" || key === "d")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    editHost.peek()?.say("Plot draws the riser from your Blocks, so you can't copy a group. To copy the Blocks, open their plan.");
    return true;
  }
  return false;
}

/** The keys of a picked closet or backbone (riser-shape-pick.ts says which and why). */
function shapeKeys(event: KeyboardEvent, svg: SVGSVGElement): boolean {
  const at = riserShapePick();
  const node = at && shapePickNode(svg, at);
  if (!at || !node || !current) {
    if (at && !node) setRiserShapePick(null);
    return false;
  }
  // A card or menu opened from the pick takes its own keys; Esc there closes it and keeps the pick.
  if (event.target instanceof Element && event.target.closest(".popover, .canvas-menu, [role=dialog]")) return false;
  if (event.key === "Escape") {
    setRiserShapePick(null);
    return false;
  }
  if (event.ctrlKey || event.metaKey) return false;
  const box = node.getBoundingClientRect();
  const plan = closetPlanOf(current);
  const name = at.kind === "closet" ? findCloset(plan, at.id)?.name ?? "this closet" : "the backbone";
  const done = (): true => {
    event.preventDefault();
    event.stopImmediatePropagation();
    return true;
  };
  if (event.key === "Enter" || event.key === "F2") {
    if (at.kind === "closet") openClosetCard(at.id, { x: box.left + 8, y: box.bottom });
    else openClosetsPane();
    return done();
  }
  if ((event.key === "F10" && event.shiftKey) || event.key === "ContextMenu") {
    node.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: box.left + Math.min(24, box.width / 2), clientY: box.top + box.height / 2 }));
    return done();
  }
  if ((event.key === "Delete" || event.key === "Backspace") && !event.shiftKey) {
    editHost.peek()?.say(`Plot draws ${name} from the Closets panel. To remove it, delete it there.`);
    return done();
  }
  const step = nudgeDelta(event.key, event);
  if (!step) return false;
  if (at.kind === "backbone") {
    editHost.peek()?.say("Plot draws the backbone between its closets. Move a closet to move it.");
    return done();
  }
  if (lockedPage(deskSheetId(svg))) {
    editHost.peek()?.say("This page is locked. Unlock it in the right panel to move its closets.");
    return done();
  }
  if (step.dxIn === 0) {
    editHost.peek()?.say(`A closet keeps its floor. To put ${name} on another floor, change its floor in the Closets panel.`);
    return done();
  }
  // Left and Right: one place along the floor, as a sideways drag drops it.
  const closet = findCloset(plan, at.id);
  const mine = boxOf(svg, at.id);
  if (!closet || !mine) return done();
  const center = (el: SVGRectElement): Spot => ({ cx: el.x.baseVal.value + el.width.baseVal.value / 2, cy: el.y.baseVal.value + el.height.baseVal.value / 2 });
  const others = plan.closets.filter((one) => one.id !== at.id && sameBuilding(one.building, closet.building) && one.buildingFloor === closet.buildingFloor).flatMap((one) => {
    const el = boxOf(svg, one.id);
    return el ? [center(el)] : [];
  });
  const slot = others.filter((one) => readsBefore(one, center(mine), mine.height.baseVal.value)).length;
  const to = Math.max(0, Math.min(others.length, slot + (step.dxIn > 0 ? 1 : -1)));
  if (to !== slot) panelAction.peek()?.({ type: "moveRiserCloset", closetId: at.id, toIndex: to }, `Moved ${closet.name}`);
  return done();
}

/** The arrows with several groups picked: every picked label moves the same step. */
function nudgeAll(svg: SVGSVGElement, step: { dxIn: number; dyIn: number }): void {
  if (!current) return;
  const keys = pickedGroupKeys(svg);
  if (keys.length === 0) return;
  if (lockedPage(deskSheetId(svg))) {
    editHost.peek()?.say("This page is locked. Unlock it in the right panel to move its labels.");
    return;
  }
  const offsets = riserLabelOffsets(current);
  const clamp = (v: number): number => Math.max(-MAX_IN, Math.min(MAX_IN, v));
  const moves = keys.map((key) => {
    const was = offsets[key] ?? { dxIn: 0, dyIn: 0 };
    return { key, dxIn: clamp(was.dxIn + step.dxIn), dyIn: clamp(was.dyIn + step.dyIn) };
  });
  burstAction.peek()?.(`nudge:riser-labels:${keys.join("|")}`, moves.length === 1 ? { type: "moveRiserLabel", ...moves[0]! } : { type: "moveRiserLabels", moves }, "Nudge", moves.length === 1 ? "Nudged the label" : `Nudged ${moves.length} labels`);
}

/** The right panel's Align and Distribute with riser groups picked (riser-align.ts). */
export function alignRiserLabels(to: AlignTo): boolean {
  const svg = document.querySelector<SVGSVGElement>("[data-desk] svg.riser-sheet");
  const sheet = svg && sheetOf(deskSheetId(svg));
  if (!svg || !sheet || !current) return false;
  if (lockedPage(sheet.id)) {
    editHost.peek()?.say("This page is locked. Unlock it in the right panel to move its labels.");
    return true;
  }
  const keys = pickedInOrder(svg);
  const { moves, stuck } = riserAlignMoves(current, sheet, keys, to);
  const spread = to === "spread-x" || to === "spread-y";
  if (moves.length > 0) panelAction.peek()?.({ type: "moveRiserLabels", moves }, spread ? "Distributed the labels" : "Aligned the labels");
  if (stuck.length > 0) editHost.peek()?.say(`${stuck.length === 1 ? "One label stayed" : `${stuck.length} labels stayed`}: a riser label moves at most ${MAX_IN} in from its group. Move ${stuck.length === 1 ? "it" : "them"} nearer first.`);
  else if (moves.length === 0) editHost.peek()?.say(keys.length < (spread ? 3 : 2) ? (spread ? "Pick three or more groups to distribute their labels" : "Pick two or more groups to align their labels") : spread ? "The labels are already spread evenly" : "The labels already line up");
  return true;
}

/** Every group drawn on the page, in page order. */
function groupKeys(svg: SVGSVGElement): string[] {
  return [...new Set([...svg.querySelectorAll("[data-riser-group]")].map((el) => el.getAttribute("data-riser-group") ?? ""))].filter(Boolean);
}

/** True while the group's Devices are still the pick, so a click elsewhere ends the label's pick too. */
function pickedNow(group: RiserGroup): boolean {
  if (!current) return false;
  const now = selection.get() ?? current.selection;
  const ids = now.kind === "pick" ? now.items.filter((item) => item.kind === "device").map((item) => item.id) : [];
  // A group on another plan than the pick's is picked beside it (riser-also-pick.ts).
  return (ids.length > 0 && ids.some((id) => group.deviceIds.includes(id))) || alsoPickedGroups(now).includes(group.key);
}

/** The plan Sheet the Device pick is on; null with no Device picked. */
function pickSheetId(): string | null {
  const now = current ? selection.get() ?? current.selection : null;
  return now?.kind === "pick" && now.items.some((item) => item.kind === "device") ? now.sheetId : null;
}

/** True when none of the group's Devices is on this plan Sheet, so the one pick cannot hold it. */
function offPlan(group: RiserGroup, sheetId: string): boolean {
  if (!current) return false;
  const on = new Set(current.devices.flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === sheetId ? [device.id] : [])));
  return !group.deviceIds.some((id) => on.has(id));
}

/** The pick an action of `pickDevices` makes, worked out now: the selection store follows a paint later. */
function pickAfter(sent: PickSent | null): PlotDocument["selection"] | null {
  if (!current || !sent) return null;
  try {
    return applyAction({ document: current, action: sent }).selection;
  } catch {
    return null;
  }
}

/** Ahead of sending a pick, so its paint shows them: the groups of `keys` it cannot hold stay picked beside it. */
function keepOffPlan(keys: readonly string[], sent: PickSent | null): void {
  if (!current) return;
  const from = selection.get() ?? current.selection;
  const next = pickAfter(sent);
  const off = next && next.kind === "pick" ? keys.filter((key) => {
    const group = groupOf(key);
    return !!group && offPlan(group, next.sheetId);
  }) : [];
  setAlsoPicked(off, next, from);
}

// --- moving a closet on its floor (Visio: drag a list member to a new place) -------------

/**
 * A closet box drags anywhere, as a Visio shape does, and stays where he
 * drops it: its own floor's runs ride with it and every line to it is redrawn
 * glued as it goes (Isaiah, Nov 10: "when i try to drag this it just snaps
 * back"). Dragged past another closet on its floor it trades places with it
 * instead, as Visio reorders a list's members: the other boxes slide aside
 * and letting go settles it into its slot. Esc puts it all back. One undo step.
 */
type ClosetDrag = {
  id: string;
  svg: SVGSVGElement;
  sheetId: string;
  x: number;
  y: number;
  pointer: number;
  moved: boolean;
  /** The box's left edge when the drag began, in Viewport inches. */
  startX: number;
  startY: number;
  width: number;
  height: number;
  /** The other boxes on its floor: their centers when the drag began. */
  others: ({ id: string } & Spot)[];
  /** Its floor's closets stand in rows (riser-pages.ts fillPlan): moving up or down can trade places too. */
  rows: boolean;
  /** How far off Plot's place it stood when the drag began (in). */
  was: LabelOffset;
  startSlot: number;
  slot: number;
  dx: number;
  dy: number;
  owner: Map<string, string>;
};
let closetDrag: ClosetDrag | null = null;

type Spot = { cx: number; cy: number };

/** One box comes before a point along its floor: in a row above it, or left of it in its own row. */
function readsBefore(one: Spot, at: Spot, height: number): boolean {
  // In rows, one box over the other: whichever center is higher comes first.
  if (Math.abs(one.cy - at.cy) > height / 2 || (one.cy !== at.cy && Math.abs(one.cx - at.cx) < height / 2)) return one.cy < at.cy;
  return one.cx < at.cx;
}

const SETTLE_MS = 160;

function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function liveSvg(page: SVGSVGElement): SVGSVGElement | null {
  return page.isConnected ? page : document.querySelector<SVGSVGElement>("[data-desk] svg.riser-sheet");
}

function boxOf(svg: SVGSVGElement, id: string): SVGRectElement | null {
  return svg.querySelector<SVGRectElement>(`rect[data-open-closet="${CSS.escape(id)}"]`);
}

/** Which closet an item belongs to: its box and words, or a group drawn in its column. Backbones run between two. */
function ownerOf(el: Element, groups: Map<string, string>): string | null {
  // The backbone's words under a box belong to that box: they ride along when it is dragged, as a shape's text does in Visio.
  const closet = el.getAttribute("data-riser-closet") ?? el.getAttribute("data-open-closet") ?? el.getAttribute("data-riser-under") ?? el.getAttribute("data-riser-pick");
  if (closet) return closet;
  const group = el.getAttribute("data-riser-group");
  return group ? groups.get(group) ?? null : null;
}

function closetItems(svg: SVGSVGElement, id: string, groups: Map<string, string>): SVGElement[] {
  return [...svg.querySelectorAll<SVGElement>("[data-riser-closet], [data-open-closet], [data-riser-group], [data-riser-under], [data-riser-pick]")].filter((el) => ownerOf(el, groups) === id);
}

/** Every box's corner as drawn now, the dragged one where the pointer holds it. */
function boxXs(svg: SVGSVGElement, ids: readonly string[], d: ClosetDrag): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  for (const id of ids) {
    const box = boxOf(svg, id);
    if (box) out.set(id, id === d.id ? { x: d.startX + d.dx, y: d.startY + d.dy } : { x: box.x.baseVal.value, y: box.y.baseVal.value });
  }
  return out;
}

/** Draw the riser for this job state in place, then slide each box from where it was to where it now is (FLIP). */
function paintRiser(d: ClosetDrag, doc: PlotDocument, settleDragged: boolean, live = false): SVGSVGElement | null {
  const svg = liveSvg(d.svg);
  const sheet = sheetOf(d.sheetId);
  if (!svg || !sheet) return null;
  const ids = [d.id, ...d.others.map((one) => one.id)];
  const was = boxXs(svg, ids, d);
  const lines = lineShapes(svg);
  const keep = current;
  const markup = renderRiserSheetSvg({ document: doc, sheet });
  current = keep;
  const holder = document.createElement("div");
  holder.innerHTML = markup;
  const fresh = holder.querySelector("svg");
  if (!fresh) return svg;
  svg.replaceChildren(...fresh.childNodes);
  // A free move redraws under the pointer every frame: nothing slides or fades, the lines just follow.
  if (!live) slide(svg, d, was, settleDragged, lines);
  return svg;
}

/** Each backbone part as drawn, so a repaint can tell which ones really changed. */
function lineShapes(svg: SVGSVGElement | null): Set<string> {
  return new Set(svg ? [...svg.querySelectorAll<SVGElement>("[data-riser-backbone]")].map(lineShape) : []);
}

function lineShape(el: SVGElement): string {
  const copy = el.cloneNode(true) as SVGElement;
  copy.removeAttribute("style");
  copy.classList.remove("is-traced");
  return copy.outerHTML;
}

function slide(svg: SVGSVGElement, d: ClosetDrag, was: Map<string, { x: number; y: number }>, settleDragged: boolean, before: Set<string>): void {
  const still = reducedMotion();
  const moving: SVGElement[] = [];
  for (const [id, from] of was) {
    const to = boxOf(svg, id);
    if (!to) continue;
    const shift = from.x - to.x.baseVal.value;
    const drop = from.y - to.y.baseVal.value;
    if (id === d.id && !settleDragged) continue;
    if (Math.hypot(shift, drop) < 0.0005 || still) continue;
    for (const el of closetItems(svg, id, d.owner)) {
      el.style.transition = "none";
      el.style.transform = `translate(${shift}px, ${drop}px)`;
      moving.push(el);
    }
  }
  // Backbones change shape as the boxes trade places: they fade in instead of jumping.
  // One already drawn the same way stays put; fading it again would blink it on drop.
  const lines = still ? [] : [...svg.querySelectorAll<SVGElement>("[data-riser-backbone]")].filter((el) => !before.has(lineShape(el)));
  for (const el of lines) {
    el.style.transition = "none";
    el.style.opacity = "0";
  }
  if (moving.length === 0 && lines.length === 0) return;
  void svg.getBoundingClientRect();
  requestAnimationFrame(() => {
    for (const el of moving) {
      el.style.transition = `transform ${SETTLE_MS}ms ease-out`;
      el.style.transform = "";
    }
    for (const el of lines) {
      el.style.transition = `opacity ${SETTLE_MS}ms ease-out`;
      el.style.opacity = "";
    }
  });
}

/** Keep the dragged box and its words under the pointer, wherever its slot now draws it. */
function holdDragged(d: ClosetDrag): void {
  const svg = liveSvg(d.svg);
  const box = svg && boxOf(svg, d.id);
  if (!svg || !box) return;
  const off = d.startX + d.dx - box.x.baseVal.value;
  const down = d.startY + d.dy - box.y.baseVal.value;
  const held = Math.hypot(off, down) < 0.0005 ? "" : `translate(${off}px, ${down}px)`;
  for (const el of closetItems(svg, d.id, d.owner)) {
    el.style.transition = "none";
    el.style.transform = held;
  }
}

function slotFor(d: ClosetDrag): number {
  // Side by side, only the sideways travel trades places: a box dragged down past its mates is still between them.
  const center = { cx: d.startX + d.dx + d.width / 2, cy: d.startY + (d.rows ? d.dy : 0) + d.height / 2 };
  return d.others.filter((one) => readsBefore(one, center, d.height)).length;
}

function previewDoc(d: ClosetDrag): PlotDocument | null {
  if (!current) return null;
  try {
    if (d.slot === d.startSlot) return applyClosetAction(current, placeAction(d));
    return applyClosetAction(current, { type: "moveRiserCloset", closetId: d.id, toIndex: d.slot });
  } catch {
    return null;
  }
}

/** The dragged closet where the pointer holds it: its place before the drag plus the drag. */
function placeAction(d: ClosetDrag): Extract<ClosetAction, { type: "placeRiserCloset" }> {
  const clamp = (v: number): number => Math.max(-MAX_IN, Math.min(MAX_IN, Math.round(v * 1000) / 1000));
  return { type: "placeRiserCloset", closetId: d.id, dxIn: clamp(d.was.dxIn + d.dx), dyIn: clamp(d.was.dyIn + d.dy) };
}

function onClosetDown(event: PointerEvent): void {
  const hit = event.target instanceof Element ? event.target.closest<SVGRectElement>(".riser-sheet rect[data-open-closet]") : null;
  const svg = hit?.closest<SVGSVGElement>("svg.riser-sheet");
  if (!hit || !svg || event.button !== 0 || !current || isEditingText() || drag || isReadOnlyTab()) return;
  const id = hit.dataset.openCloset ?? "";
  const plan = closetPlanOf(current);
  const closet = findCloset(plan, id);
  if (!closet) return;
  const mates = plan.closets.filter((one) => one.id !== id && sameBuilding(one.building, closet.building) && one.buildingFloor === closet.buildingFloor);
  const others = mates.flatMap((one) => {
    const box = boxOf(svg, one.id);
    return box ? [{ id: one.id, cx: box.x.baseVal.value + box.width.baseVal.value / 2, cy: box.y.baseVal.value + box.height.baseVal.value / 2 }] : [];
  });
  // The closet's outer box (the first hit drawn for it), whichever of its inner boxes took the press.
  const outer = boxOf(svg, id) ?? hit;
  const startX = outer.x.baseVal.value;
  const width = outer.width.baseVal.value;
  const startY = outer.y.baseVal.value;
  const height = outer.height.baseVal.value;
  const mine = { cx: startX + width / 2, cy: startY + height / 2 };
  const rows = others.some((one) => Math.abs(one.cy - mine.cy) > height / 2);
  const owner = new Map(buildRiserModel(current).groups.map((group) => [group.key, group.closetId]));
  const startSlot = others.filter((one) => readsBefore(one, mine, height)).length;
  const was = riserClosetPlaces(current)[id] ?? { dxIn: 0, dyIn: 0 };
  closetDrag = { id, svg, sheetId: deskSheetId(svg), x: event.clientX, y: event.clientY, pointer: event.pointerId, moved: false, startX, startY, width, height, others, rows, was, startSlot, slot: startSlot, dx: 0, dy: 0, owner };
}

function onClosetMove(event: PointerEvent): void {
  const d = closetDrag;
  if (!d || event.pointerId !== d.pointer) return;
  if (!d.moved && Math.hypot(event.clientX - d.x, event.clientY - d.y) < 4) return;
  event.preventDefault();
  event.stopPropagation();
  if (!d.moved) {
    const why = lockedPage(d.sheetId) ? "This page is locked. Unlock it in the right panel to move its closets." : "";
    if (why) {
      closetDrag = null;
      editHost.peek()?.say(why);
      return;
    }
    d.moved = true;
    document.documentElement.classList.add("is-riser-dragging");
  }
  d.dx = (event.clientX - d.x) * inchesPerPx(d.svg);
  d.dy = (event.clientY - d.y) * inchesPerPx(d.svg);
  const slot = slotFor(d);
  const traded = slot !== d.slot;
  d.slot = slot;
  // In its own slot the riser is redrawn with the box where the pointer holds it, so its lines follow. In
  // another closet's slot the page shows the trade, and the box rides over it until he lets go.
  if (traded) {
    cancelAnimationFrame(livePaint);
    const doc = previewDoc(d);
    if (doc) paintRiser(d, doc, false);
  } else if (slot === d.startSlot) {
    // Once a frame at most: the box itself follows the pointer at once (holdDragged), the lines a frame behind.
    cancelAnimationFrame(livePaint);
    livePaint = requestAnimationFrame(() => {
      if (closetDrag !== d) return;
      const doc = previewDoc(d);
      if (doc) paintRiser(d, doc, false, true);
      holdDragged(d);
    });
  }
  holdDragged(d);
}

/** The frame waiting to redraw the riser under a free drag. */
let livePaint = 0;

function finishClosetDrag(d: ClosetDrag, commit: boolean): void {
  closetDrag = null;
  cancelAnimationFrame(livePaint);
  // Visio keeps the shape it dragged picked.
  setRiserShapePick({ kind: "closet", id: d.id });
  document.documentElement.classList.remove("is-riser-dragging");
  justDragged = true;
  if (!current) return;
  const svg = liveSvg(d.svg);
  const ids = [d.id, ...d.others.map((one) => one.id)];
  const was = svg ? boxXs(svg, ids, d) : new Map<string, { x: number; y: number }>();
  const lines = lineShapes(svg);
  if (commit && d.slot !== d.startSlot) {
    const name = findCloset(closetPlanOf(current), d.id)?.name ?? "Closet";
    const write = (): void => {
      panelAction.peek()?.({ type: "moveRiserCloset", closetId: d.id, toIndex: d.slot }, `Moved ${name}`);
    };
    // The page already shows the closets in their new order (the drag drew it), so the box
    // settles home now and the move is written once it has. Written first, the job's step
    // and the paint held the box under the pointer for 120 to 200 ms after the release.
    if (svg && settleHeld(svg, d)) {
      pendingMove = { write, timer: window.setTimeout(flushClosetMove, SETTLE_MS + 20) };
      return;
    }
    write();
    const after = liveSvg(d.svg);
    if (after) slide(after, d, was, true, lines);
    return;
  }
  if (commit && Math.hypot(d.dx, d.dy) >= 0.005) {
    // Dropped in its own slot: it stays where he let go. The drag already drew it there, so nothing jumps.
    const name = findCloset(closetPlanOf(current), d.id)?.name ?? "Closet";
    const doc = previewDoc(d);
    if (doc) paintRiser(d, doc, false, true);
    panelAction.peek()?.(placeAction(d), `Moved ${name}`);
    return;
  }
  // Esc: the job is unchanged, so draw it as it stands and settle every box home.
  d.slot = d.startSlot;
  paintRiser(d, current, true);
}

/** A dropped closet's move, waiting for its box to settle. */
let pendingMove: { readonly write: () => void; readonly timer: number } | null = null;

/**
 * Write a dropped closet's move now. Any press, key or paint does this first,
 * so nothing reads or draws the job without it.
 */
export function flushClosetMove(): void {
  const move = pendingMove;
  if (!move) return;
  pendingMove = null;
  window.clearTimeout(move.timer);
  move.write();
}

/**
 * Slide the dragged box from under the pointer to the slot the drag drew it in.
 * Web Animations, not the style attribute: the paint that writes the move changes
 * the page in place (paint-slots.ts) and would take an inline transform off mid-slide.
 * False when there is nothing to animate, so the caller writes at once.
 */
function settleHeld(svg: SVGSVGElement, d: ClosetDrag): boolean {
  const box = boxOf(svg, d.id);
  if (!box || reducedMotion()) return false;
  const off = d.startX + d.dx - box.x.baseVal.value;
  const down = d.startY + d.dy - box.y.baseVal.value;
  const items = closetItems(svg, d.id, d.owner);
  for (const el of items) {
    el.style.transition = "none";
    el.style.transform = "";
    if (Math.hypot(off, down) >= 0.0005 && typeof el.animate === "function") {
      el.animate([{ transform: `translate(${off}px, ${down}px)` }, { transform: "translate(0px, 0px)" }], { duration: SETTLE_MS, easing: "ease-out" });
    }
  }
  return items.length > 0;
}

function onClosetUp(event: PointerEvent): void {
  const d = closetDrag;
  if (!d || event.pointerId !== d.pointer) return;
  if (!d.moved) {
    closetDrag = null;
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  finishClosetDrag(d, true);
}

function cancelClosetDrag(): boolean {
  const d = closetDrag;
  if (!d) return false;
  if (d.moved) finishClosetDrag(d, false);
  else closetDrag = null;
  return true;
}

/** Screen px of the unseen stroke a riser line picks from (maxGraph `Shape.svgStrokeTolerance`). */
const HIT_PX = 8;
let hitWidth = "0.08px";
let hitPage: SVGSVGElement | null = null;
let hitStale = true;

/**
 * The hit stroke's width in the riser's own units: inches, written as CSS px,
 * which are SVG user units. Chrome hit-tests a non-scaling stroke at its
 * unscaled width (8 px there was 2 px at Fit), so the width follows the zoom.
 */
export function riserHitWidth(): string {
  return hitWidth;
}

function syncHitWidth(): void {
  const svg = document.querySelector<SVGSVGElement>("[data-desk] svg.riser-sheet");
  if (!svg || (svg === hitPage && !hitStale)) return;
  const a = screenMatrix(svg)?.a ?? 0;
  if (!(a > 0)) return;
  hitPage = svg;
  hitStale = false;
  hitWidth = `${Math.round((HIT_PX / a) * 10000) / 10000}px`;
  svg.style.setProperty("--rs-hit", hitWidth);
}

offerFirstPick((back) => {
  const svg = document.querySelector<SVGSVGElement>("[data-desk] svg.riser-sheet");
  if (!svg || !current || picked || member || (selection.get() ?? current.selection).kind !== "none") return false;
  const keys = groupKeys(svg);
  if (keys.length === 0) return false;
  pickGroups([keys[back ? keys.length - 1 : 0]!], false);
  return true;
});

export function bindRiserTrace(): void {
  // A change that lays the page out again glides what it moved instead of jumping (riser-glide.ts).
  bindRiserGlide();
  // Hand-drawn risers and system diagrams pick like Visio pages too (diagram-page.ts).
  bindDiagramPage();
  camera.onChange(() => (hitStale = true));
  document.addEventListener("pointermove", syncHitWidth, { capture: true, passive: true });
  // A part's pick ends with its group's: a click elsewhere, the panel, Esc or Undo.
  selection.onChange(() => {
    const group = member ? groupOf(member.key) : undefined;
    if (member && !(group && pickedNow(group))) setMember(null);
    // Any real pick ends a closet's or a backbone's.
    const now = selection.get();
    if (now && now.kind !== "none") setRiserShapePick(null);
  });
  document.addEventListener("pointerover", (event) => {
    if (!drag?.moved) light(traced(event.target));
  });
  // What a line, label or box stands for shows as its tip on hover, as a Visio shape's
  // ScreenTip does. A click used to say it in a toast that popped on every pick (riser walk, 2026-10-21).
  document.addEventListener("pointerover", (event) => {
    const hit = traced(event.target);
    const el = event.target instanceof Element ? event.target.closest<SVGElement>(TRACED) : null;
    if (!hit || !el || !current) return;
    // No tip over an open shape menu: the pick under it is redrawn, and the tip came up on top of the menu.
    if (document.querySelector(".canvas-menu")) {
      delete el.dataset.tip;
      return;
    }
    const words = describeTrace(current, hit.attr, hit.value);
    if (words) el.dataset.tip = words;
    else delete el.dataset.tip;
  }, true);
  window.addEventListener("contextmenu", () => {
    if (!document.querySelector("[data-desk] svg.riser-sheet")) return;
    document.querySelectorAll<SVGElement>(".riser-sheet [data-tip]").forEach((el) => delete el.dataset.tip);
  }, true);
  // The click a drag ends with is swallowed, however late it comes: after Esc he may hold the
  // button a while, and that release used to land on the desk and let go of the pick.
  document.addEventListener("pointerdown", () => (justDragged = false), true);
  document.addEventListener("pointerdown", flushClosetMove, true);
  window.addEventListener("keydown", flushClosetMove, true);
  document.addEventListener("pointerdown", onLabelDown, true);
  document.addEventListener("pointermove", onLabelMove, true);
  document.addEventListener("pointerup", onLabelUp, true);
  document.addEventListener("pointercancel", () => cancelDrag() || cancelClosetDrag(), true);
  document.addEventListener("pointerdown", onClosetDown, true);
  document.addEventListener("pointermove", onClosetMove, true);
  document.addEventListener("pointerup", onClosetUp, true);
  // On the window, ahead of the desk's own nudge (desk-tools.ts), which would move the plan's Devices.
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onPaperDown, true);
  window.addEventListener("keydown", onSelectAll, true);
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-riser-align]") : null;
    if (!button) return;
    event.preventDefault();
    alignRiserLabels(button.dataset.riserAlign as AlignTo);
  });
  document.addEventListener("click", (event) => {
    if (justDragged) {
      justDragged = false;
      event.stopPropagation();
      return;
    }
    const hit = traced(event.target);
    if (!hit || !current) return;
    event.stopPropagation();
    // One selection (slice 3): a click on a group picks its Devices, so the right panel shows their card and Show on.
    const group = hit.attr === "data-riser-group" ? groupOf(hit.value) : undefined;
    // Shift, Ctrl or Cmd adds the group to the pick (slice 16), so two groups share one selection bar.
    const adding = event.shiftKey || event.ctrlKey || event.metaKey;
    // A second, separate click on the picked group picks the part under it (Visio's subselect).
    // The click a double-click ends with keeps the part, so the double-click edits it.
    if (group && !adding && picked === group.key && pickedNow(group)) {
      if (event.detail <= 1 || !member) {
        const onLabel = event.target instanceof Element && event.target.closest("[data-riser-label]");
        setMember({ key: group.key, part: onLabel ? "label" : "symbol" });
      }
      return;
    }
    setMember(null);
    // A closet box or a backbone picks as a shape (riser-shape-pick.ts); it holds no Devices.
    if (!adding) setRiserShapePick(hit.attr === "data-riser-closet" ? { kind: "closet", id: hit.value } : hit.attr === "data-riser-backbone" ? { kind: "backbone", id: hit.value } : null);
    const now = selection.get() ?? current.selection;
    const also = adding ? [...alsoPickedGroups(now)] : [];
    const planId = adding ? pickSheetId() : null;
    // Shift+click on a group of another floor: the pick holds one plan's Devices, so the group is
    // picked beside it, and moves and lines up with the rest (Visio adds any shape on the page).
    if (group && planId && offPlan(group, planId)) {
      const had = also.includes(group.key);
      setAlsoPicked(had ? also.filter((key) => key !== group.key) : [...also, group.key], now);
      pickOrder = had ? pickOrder.filter((key) => key !== group.key) : [...pickOrder.filter((key) => key !== group.key), group.key];
      picked = null;
      repaintApp.peek()?.();
      return;
    }
    const ids = group ? withPicked(current, now, group.deviceIds, adding) : [];
    // The group is one shape: its words are the part that moves, so the arrows and F2 act on them.
    picked = group && !adding ? group.key : null;
    if (group) {
      const had = pickedNow(group);
      pickOrder = !adding ? [group.key] : had ? pickOrder.filter((key) => key !== group.key) : [...pickOrder, group.key];
    }
    // The last group on the pick's own plan came out: the groups beside it are the pick now.
    if (group && ids.length === 0 && also.length > 0) {
      const order = pickOrder;
      pickGroups(also, false);
      pickOrder = order.filter((key) => also.includes(key));
      return;
    }
    // Quiet, as Tab, Ctrl+A and a box select are: the outlines and the selection bar are the answer
    // (Visio says nothing on a pick). A toast on every click covered the top of the page.
    if (ids.length > 0) {
      const deskId = document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? "";
      keepOffPlan(also, pickSent(current, ids, deskId));
      pickDevices(current, ids, deskId, true);
    }
    // A backbone or a closet has no Devices of its own to pick: a click on it lets go of the last pick, as a click on another shape does in Visio.
    else if (group || !adding) panelAction.peek()?.({ type: "clearSelection" }, "");
  }, true);
  document.addEventListener("dblclick", (event) => {
    // Found by the pointer, not only the target: in Sheet mode the Viewport's own layers sit over the drawing, and
    // the words under them (a closet's name, "Backbone: ...", a floor's name) opened nothing.
    const stack = [event.target, ...document.elementsFromPoint(event.clientX, event.clientY)];
    // A closet's name and a floor's name take no pointer of their own (a press there is the paper's): found by their boxes.
    const worded = (): SVGElement | undefined =>
      [...document.querySelectorAll<SVGElement>(".riser-sheet text[data-riser-closet], .riser-sheet text[data-riser-floor]")].find((node) => {
        const box = node.getBoundingClientRect();
        return event.clientX >= box.left - 2 && event.clientX <= box.right + 2 && event.clientY >= box.top - 2 && event.clientY <= box.bottom + 2;
      });
    const under = stack.map((node) => (node instanceof Element ? node.closest<SVGElement>(`.riser-sheet [data-riser-floor], ${TRACED}`) : null)).find((node) => node) ?? worded();
    if (!under) return;
    // A closet's box opens its card (page-go.ts, through the desk), not the Closets panel.
    if (under.matches("[data-open-closet]:not([data-riser-closet])")) return;
    // A floor's name opens the plan that names it (its Sheet name, or its Floor).
    if (under.hasAttribute("data-riser-floor") && current) {
      event.preventDefault();
      event.stopPropagation();
      openFloorSource(under.dataset.riserFloor ?? "", (under.textContent ?? "").trim());
      return;
    }
    const hit = traced(under);
    if (!hit || !current) return;
    event.preventDefault();
    if (hit.attr !== "data-riser-group") {
      // It opens a left pane and no more: going into the Viewport behind the pane was a second effect of one
      // double-click (desk.ts, the integrator's check of v298).
      event.stopPropagation();
      openClosetsPane();
      // And the field that sets the words under the pointer: the closet's name or what is inside it, the backbone's cable.
      const words = under instanceof SVGTextElement ? (under.textContent ?? "").trim() : "";
      focusClosetsField(closetsFieldFor(hit, words));
      return;
    }
    event.stopPropagation();
    // On the words: type over them in place, as Visio edits a shape's text on a double-click.
    const label = under.closest<SVGElement>("[data-riser-label]");
    if (label) {
      editRiserLabel(label.dataset.riserLabel ?? hit.value);
      return;
    }
    showRiserGroupOnPlan(hit.value);
  }, true);
}

// --- area select and Ctrl+A (Visio: "Select shapes on a page") -------------

const RISER_ITEMS = ".riser-sheet [data-riser-group], .riser-sheet [data-riser-backbone], .riser-sheet [data-riser-closet], .riser-sheet [data-open-closet]";
let cancelArea: (() => void) | null = null;

/** Pick the groups' Devices, as Shift+clicks on each would. */
function pickGroups(keys: readonly string[], adding: boolean): void {
  if (!current) return;
  const sheetId = document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? "";
  const ids = [...new Set(keys.flatMap((key) => groupOf(key)?.deviceIds ?? []))];
  // A pick holds one plan Sheet's Devices (show-on.ts): lead with the Sheet that holds most of them.
  const sheetOf = new Map(current.devices.map((device) => [device.id, device.placement.kind === "placed" ? device.placement.sheetId : ""]));
  const count = new Map<string, number>();
  for (const id of ids) count.set(sheetOf.get(id) ?? "", (count.get(sheetOf.get(id) ?? "") ?? 0) + 1);
  ids.sort((a, b) => (count.get(sheetOf.get(b) ?? "") ?? 0) - (count.get(sheetOf.get(a) ?? "") ?? 0));
  const also = adding ? [...alsoPickedGroups(selection.get() ?? current.selection)] : [];
  const all = adding ? withPicked(current, selection.get() ?? current.selection, ids, true) : ids;
  picked = !adding && keys.length === 1 ? keys[0] ?? null : null;
  pickOrder = adding ? [...pickOrder, ...keys.filter((key) => !pickOrder.includes(key))] : [...keys];
  clearFramePick();
  // Quiet: the outlines and the selection bar (which says what was left out) are the answer.
  if (all.length > 0) {
    // The groups on other floors than the pick's plan stay picked beside it (riser-also-pick.ts).
    keepOffPlan([...also, ...keys], pickSent(current, all, sheetId));
    pickDevices(current, all, sheetId, true);
  } else if (!adding) panelAction.peek()?.({ type: "clearSelection" }, "");
}

/**
 * A drag from empty riser paper boxes groups (area-select.ts): left to right a
 * group is picked when every part of it, symbol and words, lies inside; right
 * to left, when the box touches any part of it. Closets and
 * backbones have no Devices of their own, so they are left out. A press that
 * does not travel lets go of the pick and picks the Viewport frame, as before.
 */
function onPaperDown(event: PointerEvent): void {
  const paper = paperPressOn(event, "svg.riser-sheet");
  if (!paper || !current || drag || closetDrag) return;
  // A press outside the label being typed ends the typing and keeps it (Visio, Survey). This
  // handler stops the press before the editor's own outside-press listener on the document hears it.
  if (isEditingText()) commitTextEditor();
  if (document.elementsFromPoint(event.clientX, event.clientY).some((node) => node.matches(RISER_ITEMS))) return;
  // Ahead of the frame's own pick (desk-tools.ts), which would flash blue under a box select.
  event.stopPropagation();
  event.preventDefault();
  const { svg, sheetId } = paper;
  cancelArea = startAreaSelect(event, {
    area: ({ caught, mode, adding, removing }) => {
      const parts = new Map<string, Element[]>();
      for (const el of svg.querySelectorAll("[data-riser-group]")) {
        const key = el.getAttribute("data-riser-group") ?? "";
        parts.set(key, [...(parts.get(key) ?? []), el]);
      }
      const took = [...parts].filter(([, els]) => (mode === "crossing" ? els.some(caught) : els.every(caught))).map(([key]) => key);
      if (!adding && !removing) setRiserShapePick(null);
      if (removing) {
        const left = [...parts.keys()].filter((key) => !took.includes(key) && groupOf(key) !== undefined && pickedNow(groupOf(key)!));
        pickGroups(left, false);
      } else pickGroups(took, adding);
    },
    click: () => {
      picked = null;
      setRiserShapePick(null);
      if (current && current.selection.kind !== "none") panelAction.peek()?.({ type: "clearSelection" }, "");
      pickFrameAt(sheetId, event);
    },
    ended: () => (cancelArea = null),
  });
}

/** Ctrl+A on a riser picks every group's Devices (Visio's Select All). Esc ends a box select first. */
function onSelectAll(event: KeyboardEvent): void {
  if (event.key === "Escape" && cancelArea) {
    cancelArea();
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== "a") return;
  if (isTextEntryTarget(event.target) || isEditingText()) return;
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const svg = desk?.querySelector("svg.riser-sheet");
  if (!svg || (desk?.dataset.focus !== "sheet" && desk?.dataset.focus !== "viewport")) return;
  event.preventDefault();
  event.stopPropagation();
  pickGroups([...new Set([...svg.querySelectorAll("[data-riser-group]")].map((el) => el.getAttribute("data-riser-group") ?? ""))].filter(Boolean), false);
}

/**
 * Open the Closets pane through its rail button, so it slides in (pane-slide.ts).
 * A repaint of the whole app popped it in one frame and pushed the page sideways.
 * (page-go.ts openPaneStill does the same; importing it here would loop.)
 */
export function openClosetsPane(): void {
  const rail = document.querySelector<HTMLElement>('[data-left-panel="closets"]');
  if (rail?.getAttribute("aria-pressed") === "true") return;
  if (rail) {
    rail.click();
    return;
  }
  openLeftPanel("closets");
  repaintApp.peek()?.();
}

/** The Closets panel's field that sets a closet's or a backbone's words on the riser. */
function closetsFieldFor(hit: { attr: string; value: string }, words: string): string {
  const id = CSS.escape(hit.value);
  if (hit.attr === "data-riser-backbone") return `[data-cl-bb="${id}"][data-cl-bb-field="cables"]`;
  const closet = current ? closetPlanOf(current).closets.find((item) => item.id === hit.value) : undefined;
  // "PP", "C6", "SW-1-01", "(by others)": the words he typed under Inside. Everything else leads with the name.
  const inside = Boolean(closet && words && closet.contents.some((item) => item.toLowerCase().includes(words.replace(/^\(|\)$/g, "").toLowerCase())));
  return `[data-cl-closet="${id}"][data-cl-field="${inside ? "contents" : "name"}"]`;
}

/** Once the Closets panel has drawn: its field in view, focused, its words selected, and marked for a moment. */
function focusClosetsField(selector: string): void {
  let tries = 0;
  const go = (): void => {
    const el = document.querySelector<HTMLElement>(`[data-closets-pane] ${selector}`);
    if (!el) {
      if ((tries += 1) < 30) window.setTimeout(go, 50);
      return;
    }
    el.scrollIntoView({ block: "center" });
    el.focus({ preventScroll: true });
    if (el instanceof HTMLInputElement) el.select();
    el.classList.remove("is-found");
    void el.offsetWidth;
    el.classList.add("is-found");
    window.setTimeout(() => el.classList.remove("is-found"), 1400);
  };
  window.requestAnimationFrame(go);
}

/**
 * A floor's name on the riser comes from the plan of that floor: its Sheet name where that names the floor
 * ("Lower Level Plan"), else its Floor. A double-click opens that plan with the name field ready.
 */
function openFloorSource(key: string, name: string): void {
  if (!current) return;
  const cut = key.lastIndexOf("|");
  const building = key.slice(0, cut);
  const floor = Number(key.slice(cut + 1));
  const plan = current.sections.find((section) => section.letter === "B")?.sheets.find((sheet) => sheet.kind === "plan" && sheet.buildingFloor === floor && sameBuilding(sheet.building ?? "", building));
  if (!plan) {
    editHost.peek()?.say(`Plot names ${name || "this floor"} from its number. A plan Page on this floor can give it another name.`);
    return;
  }
  document.querySelector<HTMLElement>(`[data-sheet-tabs] [data-open-sheet="${CSS.escape(plan.id)}"], [data-open-sheet="${CSS.escape(plan.id)}"]`)?.click();
  // "1st Floor" is the plan's Floor in words; any other name ("Lower Level") is read from the plan's Sheet name.
  const field = !name || name === floorName(floor) ? "sheet-floor" : "sheet-name";
  editHost.peek()?.say(`${name || "This floor"} comes from ${drawingNumber(plan.id)}: its ${field === "sheet-floor" ? "Floor" : "Page name"}. Change it here to change it on the riser.`);
  let tries = 0;
  const go = (): void => {
    const el = document.querySelector<HTMLInputElement>(`.pp-body [data-pp-edit="${field}"]`);
    if (!el || document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId !== plan.id) {
      if ((tries += 1) < 40) window.setTimeout(go, 50);
      return;
    }
    el.scrollIntoView({ block: "nearest" });
    el.focus({ preventScroll: true });
    el.select();
  };
  window.requestAnimationFrame(go);
}

/** Open the plan Sheet that holds the group's first Device, with the group's Devices there picked. */
export function showRiserGroupOnPlan(key: string): boolean {
  const group = groupOf(key);
  const first = current?.devices.find((device) => group?.deviceIds.includes(device.id) && device.placement.kind === "placed");
  if (!current || !group || !first || first.placement.kind !== "placed") return false;
  const sheetId = first.placement.sheetId;
  const ids = current.devices.filter((device) => group.deviceIds.includes(device.id) && device.placement.kind === "placed" && device.placement.sheetId === sheetId).map((device) => device.id);
  document.querySelector<HTMLElement>(`[data-sheet-tabs] [data-open-sheet="${CSS.escape(sheetId)}"], [data-open-sheet="${CSS.escape(sheetId)}"]`)?.click();
  panelAction.peek()?.({ type: "selectItems", sheetId, items: ids.map((id) => ({ kind: "device" as const, id })) }, `${ids.length} selected`);
  return true;
}

/**
 * A right-click on a group picks it, as a plain click does, unless it is
 * picked already (Visio keeps the selection a right-click lands in).
 */
/** The closet a riser group runs to and its Devices, for the group's menu. */
export function riserGroupHome(key: string): { closetId: string; deviceIds: readonly string[] } | null {
  const group = groupOf(key);
  return group ? { closetId: group.closetId, deviceIds: group.deviceIds } : null;
}

export function pickRiserGroup(key: string): void {
  const group = groupOf(key);
  if (!current || !group) return;
  picked = key;
  if (pickedNow(group)) return;
  pickDevices(current, group.deviceIds, document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? "", true);
}

/** Has the group's label been dragged off its place? */
export function riserLabelMoved(key: string): boolean {
  const at = current ? riserLabelOffsets(current)[key] : undefined;
  return Boolean(at && (at.dxIn !== 0 || at.dyIn !== 0));
}

/** Have the group's words been typed over? */
export function riserLabelRetyped(key: string): boolean {
  return Boolean(current && riserLabelWords(current)[key]);
}

/** A riser's page is locked while it stands as issued: its labels keep still. */
export function riserPageLocked(): boolean {
  const svg = document.querySelector<SVGSVGElement>("[data-desk] svg.riser-sheet");
  return svg ? lockedPage(deskSheetId(svg)) : false;
}
