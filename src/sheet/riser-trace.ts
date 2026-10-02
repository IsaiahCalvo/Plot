import { findCloset, closetLabel, closetPlanOf } from "../document/closets.ts";
import type { PlotDocument } from "../document/model.ts";
import { backboneText } from "../document/riser/riser-draw-backbones.ts";
import { buildRiserModel, type RiserGroup } from "../document/riser/riser-model.ts";
import { tagRange } from "../document/riser/riser-words.ts";
import { drawingNumber } from "../document/sheet.ts";
import { openLeftPanel } from "../shell/chrome-state.ts";
import { repaintApp } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { editHost } from "./edit-spec.ts";

/**
 * Every riser line traces back to real cables. Hover lights the whole run;
 * a click says what it carries and where; a double-click on a group opens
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
    return `${tagRange(devices)}: ${group.cableText} to ${closet ? closetLabel(closet) : "its closet"}${sheets.length ? `, on ${sheets.join(", ")}` : ""}. Double-click to select them.`;
  }
  if (attr === "data-riser-backbone") {
    const backbone = plan.backbones.find((item) => item.id === value);
    const from = backbone && findCloset(plan, backbone.fromClosetId);
    const to = backbone && findCloset(plan, backbone.toClosetId);
    return backbone && from && to ? `${closetLabel(from)} to ${closetLabel(to)}: ${backboneText(backbone, document)}. Double-click to edit it.` : "";
  }
  const closet = findCloset(plan, value);
  return closet ? `${closetLabel(closet)}. Double-click to edit it.` : "";
}

export function bindRiserTrace(): void {
  document.addEventListener("pointerover", (event) => light(traced(event.target)));
  document.addEventListener("click", (event) => {
    const hit = traced(event.target);
    if (!hit || !current) return;
    event.stopPropagation();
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
