import { riserLabelOffsets } from "../document/overrides.ts";
import { findCloset, closetLabelIn, closetPlanOf } from "../document/closets.ts";
import type { PlotDocument } from "../document/model.ts";
import { backboneText } from "../document/riser/riser-draw-backbones.ts";
import { buildRiserModel, type RiserGroup } from "../document/riser/riser-model.ts";
import { tagRange } from "../document/riser/riser-words.ts";
import { drawingNumber } from "../document/sheet.ts";
import { openLeftPanel } from "../shell/chrome-state.ts";
import { repaintApp } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { pickDevices, withPicked } from "../shell/show-on.ts";
import { selection } from "../shell/contracts.ts";
import { editHost } from "./edit-spec.ts";

/**
 * Every riser line traces back to real cables. Hover lights the whole run;
 * a click picks its Devices and says what it carries and where; a double-click on a group opens
 * its plan Sheet with those Devices selected, and on a Closet or backbone
 * opens the Closets panel.
 */

let current: PlotDocument | null = null;

export function rememberRiserDocument(document: PlotDocument): void {
  current = document;
}

const ATTRS = ["data-riser-group", "data-riser-backbone", "data-riser-closet"] as const;

function traced(target: EventTarget | null): { attr: (typeof ATTRS)[number]; value: string } | null {
  const el = target instanceof Element ? target.closest(".riser-sheet [data-riser-group], .riser-sheet [data-riser-backbone], .riser-sheet [data-riser-closet]") : null;
  if (!el) return null;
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
    return `${tagRange(devices)}: ${group.missing ? "no cable set" : group.cableText} to ${closet ? closetLabelIn(closet, plan.closets) : "its closet"}${sheets.length ? `, on ${sheets.join(", ")}` : ""}. Double-click to see them on the plan. Drag the label to move it.`;
  }
  if (attr === "data-riser-backbone") {
    const backbone = plan.backbones.find((item) => item.id === value);
    const from = backbone && findCloset(plan, backbone.fromClosetId);
    const to = backbone && findCloset(plan, backbone.toClosetId);
    return backbone && from && to ? `${closetLabelIn(from, plan.closets)} to ${closetLabelIn(to, plan.closets)}: ${backboneText(backbone, document)}. Double-click to edit it.` : "";
  }
  const closet = findCloset(plan, value);
  return closet ? `${closetLabelIn(closet, plan.closets)}. Double-click to edit it.` : "";
}

/**
 * Dragging a group's label moves it on the riser (one undo step), so he can
 * clear a crowded spot. The label's lines move together; the branch keeps
 * its tick and stretches to meet the label.
 */
let drag: { key: string; svg: SVGSVGElement; x: number; y: number; dx: number; dy: number; moved: boolean; pointer: number } | null = null;
let justDragged = false;

function svgDelta(svg: SVGSVGElement, dxPx: number, dyPx: number): { dx: number; dy: number } {
  const m = svg.getScreenCTM();
  return m ? { dx: dxPx / m.a, dy: dyPx / m.d } : { dx: 0, dy: 0 };
}

function labelsOf(key: string): SVGTextElement[] {
  return [...document.querySelectorAll<SVGTextElement>(`.riser-sheet text[data-riser-label="${CSS.escape(key)}"]`)];
}

function onLabelDown(event: PointerEvent): void {
  const el = event.target instanceof Element ? event.target.closest<SVGTextElement>(".riser-sheet text[data-riser-label]") : null;
  const svg = el?.closest<SVGSVGElement>("svg.riser-sheet");
  if (!el || !svg || event.button !== 0 || !current) return;
  drag = { key: el.dataset.riserLabel ?? "", svg, x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: false, pointer: event.pointerId };
}

function onLabelMove(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointer) return;
  if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
  drag.moved = true;
  event.preventDefault();
  event.stopPropagation();
  const { dx, dy } = svgDelta(drag.svg, event.clientX - drag.x, event.clientY - drag.y);
  drag.dx = dx;
  drag.dy = dy;
  for (const el of labelsOf(drag.key)) el.setAttribute("transform", `translate(${dx} ${dy})`);
}

function onLabelUp(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointer) return;
  const done = drag;
  drag = null;
  if (!done.moved || !current) return;
  event.preventDefault();
  event.stopPropagation();
  justDragged = true;
  setTimeout(() => (justDragged = false), 0);
  const was = riserLabelOffsets(current)[done.key] ?? { dxIn: 0, dyIn: 0 };
  const said = panelAction.peek()?.({ type: "moveRiserLabel", key: done.key, dxIn: was.dxIn + done.dx, dyIn: was.dyIn + done.dy }, "Label moved");
  if (typeof said === "string" && said) {
    for (const el of labelsOf(done.key)) el.removeAttribute("transform");
    editHost.peek()?.say(said);
  }
}

export function bindRiserTrace(): void {
  document.addEventListener("pointerover", (event) => light(traced(event.target)));
  document.addEventListener("pointerdown", onLabelDown, true);
  document.addEventListener("pointermove", onLabelMove, true);
  document.addEventListener("pointerup", onLabelUp, true);
  document.addEventListener("pointercancel", () => {
    if (drag) for (const el of labelsOf(drag.key)) el.removeAttribute("transform");
    drag = null;
  }, true);
  document.addEventListener("click", (event) => {
    if (justDragged) {
      event.stopPropagation();
      return;
    }
    const hit = traced(event.target);
    if (!hit || !current) return;
    event.stopPropagation();
    // One selection (slice 3): a click on a group picks its Devices, so the right panel shows their card and Show on.
    const group = hit.attr === "data-riser-group" ? groupOf(hit.value) : undefined;
    // Shift, Ctrl or Cmd adds the group to the pick (slice 16), so two groups share one selection bar.
    const ids = group ? withPicked(current, selection.get() ?? current.selection, group.deviceIds, event.shiftKey || event.ctrlKey || event.metaKey) : [];
    if (ids.length > 0) pickDevices(current, ids, document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? "");
    else if (group) panelAction.peek()?.({ type: "clearSelection" }, "");
    const words = describeTrace(current, hit.attr, hit.value);
    if (words) editHost.peek()?.say(words);
  }, true);
  document.addEventListener("dblclick", (event) => {
    const hit = traced(event.target);
    if (!hit || !current) return;
    event.preventDefault();
    event.stopPropagation();
    if (hit.attr !== "data-riser-group") {
      openLeftPanel("closets");
      repaintApp.peek()?.();
      return;
    }
    const group = groupOf(hit.value);
    const first = current.devices.find((device) => group?.deviceIds.includes(device.id) && device.placement.kind === "placed");
    if (!group || !first || first.placement.kind !== "placed") return;
    const sheetId = first.placement.sheetId;
    const ids = current.devices.filter((device) => group.deviceIds.includes(device.id) && device.placement.kind === "placed" && device.placement.sheetId === sheetId).map((device) => device.id);
    document.querySelector<HTMLElement>(`[data-sheet-tabs] [data-open-sheet="${CSS.escape(sheetId)}"], [data-open-sheet="${CSS.escape(sheetId)}"]`)?.click();
    panelAction.peek()?.({ type: "selectItems", sheetId, items: ids.map((id) => ({ kind: "device" as const, id })) }, `${ids.length} selected`);
  }, true);
}
