import "../styles/enlarged-plans.css";
import { findBlock, type Device, type Stencil } from "../document/device.ts";
import { enlargedCaption, enlargedCrop, enlargedScaleChoices, insideCrop, planToFrame, type EnlargedPlan } from "../document/enlarged-plans.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { Sheet } from "../document/sheet.ts";
import { closetLabel, riserCloset } from "../document/closets.ts";
import type { Closet } from "../document/links/types.ts";
import { underlayDisplayOf } from "../document/underlay-display.ts";
import { figureSvg } from "./figures.ts";
import { drawnSymbol, type SymbolHost } from "../document/plan-symbols.ts";

/**
 * Enlarged closet plans on the desk (ledger G14). Each one is a frame on the
 * paper that shows a crop of the floor plan at its own scale, the Devices in
 * that crop at their own paper size, and the caption under it, as the PDF
 * prints it (print-enlarged.ts). The frame drags to move; the corner grip
 * resizes it; a click picks it and opens its card (name, closet, scale).
 */

let pickedId: string | null = null;

export function pickedEnlargedPlan(): string | null {
  return pickedId;
}

export function pickEnlargedPlan(id: string | null): void {
  pickedId = id;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type Host = SymbolHost & { readonly devices: readonly Device[]; readonly stencil: Stencil; readonly closets?: readonly Closet[] };

function symbolOf(host: Host, device: Device): string {
  const drawn = drawnSymbol(host, device);
  return drawn ? figureSvg(drawn.key, drawn.turnDeg ? `style="transform:rotate(${drawn.turnDeg}deg)"` : "", drawn.style) : "";
}

function devicesHtml(host: Host, sheet: Sheet, plan: EnlargedPlan, px: number): string {
  const crop = enlargedCrop(sheet, plan);
  return host.devices
    .flatMap((device) => {
      const p = device.placement;
      if (p.kind !== "placed" || p.sheetId !== sheet.id || isLayerHidden(sheet.layerStates, device.layerId) || !insideCrop(crop, p)) return [];
      const block = findBlock(host.stencil, device.blockId);
      if (!block) return [];
      const at = planToFrame(sheet, plan, p);
      const left = (at.xIn - plan.xIn - p.widthIn / 2) * px;
      const top = (at.yIn - plan.yIn - p.heightIn / 2) * px;
      return [
        `<span class="enlarged-plan-device" style="left:${left}px;top:${top}px;width:${p.widthIn * px}px;height:${p.heightIn * px}px">${symbolOf(host, device)}<span class="enlarged-plan-tag">${esc(device.name)}</span></span>`,
      ];
    })
    .join("");
}

function cardHtml(host: Host, sheet: Sheet, plan: EnlargedPlan): string {
  const closets = host.closets ?? [];
  const closetOptions = [`<option value="">None</option>`, ...closets.map((closet) => `<option value="${esc(closet.id)}"${closet.id === plan.closetId ? " selected" : ""}>${esc(closetLabel(riserCloset(closet)))}</option>`)].join("");
  const choices = enlargedScaleChoices(sheet);
  const scaleOptions = choices.length
    ? choices.map((choice) => `<option value="${choice.paperInPerWorldIn}"${Math.abs(choice.paperInPerWorldIn - plan.paperInPerWorldIn) < 1e-9 ? " selected" : ""}>${esc(choice.label)}</option>`).join("")
    : `<option value="">Set the plan's scale first</option>`;
  return `<div class="enlarged-plan-card" data-enlarged-card>
    <label>Name<input data-enlarged-name type="text" value="${esc(plan.title)}" placeholder="Closet 2A" maxlength="60"></label>
    ${closets.length ? `<label>Closet<select data-enlarged-closet>${closetOptions}</select></label>` : ""}
    <label>Scale<select data-enlarged-scale${choices.length ? "" : " disabled"}>${scaleOptions}</select></label>
    <button type="button" class="enlarged-plan-delete" data-enlarged-delete>Delete</button>
  </div>`;
}

export function renderEnlargedPlansHtml(input: { host: Host; sheet: Sheet; pxPerIn: number }): string {
  const px = input.pxPerIn;
  return (input.sheet.enlargedPlans ?? [])
    .map((plan) => {
      const picked = plan.id === pickedId;
      const tone = underlayDisplayOf(input.sheet.viewport.underlay).tone;
      return `<div class="enlarged-plan${picked ? " is-picked" : ""}" data-enlarged-plan="${esc(plan.id)}" data-tone="${tone}" style="left:${plan.xIn * px}px;top:${plan.yIn * px}px;width:${plan.widthIn * px}px;height:${plan.heightIn * px}px">
        <div class="enlarged-plan-crop" data-enlarged-crop></div>
        <div class="enlarged-plan-devices">${devicesHtml(input.host, input.sheet, plan, px)}</div>
        <p class="enlarged-plan-caption">${esc(enlargedCaption(input.sheet, plan))}</p>
        <span class="enlarged-plan-grip" data-enlarged-resize title="Drag to resize"></span>
        ${picked ? cardHtml(input.host, input.sheet, plan) : ""}
      </div>`;
    })
    .join("");
}
