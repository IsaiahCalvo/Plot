import { closetLabel, riserCloset } from "../document/closets.ts";
import type { Closet } from "../document/links/types.ts";
import type { Sheet } from "../document/sheet.ts";
import { planScaleOf } from "../document/enlarged-plans.ts";
import { viewportScaleChoices, type PlotViewport } from "../document/viewports.ts";
import { icon } from "../shell/icons.ts";
import { calloutTag } from "../document/view-callout.ts";

/**
 * A picked view's card (docs/ui/viewports/DESIGN.md): name, closet, scale,
 * turn, lock, the layers it shows, pan the plan inside it, delete. Rayon's
 * 28 px controls and 12 px type, Lucide icons, tokens only.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type CardHost = {
  readonly closets?: readonly Closet[];
  readonly layers?: readonly { readonly id: string; readonly name: string }[];
};

const TURNS = [0, 90, 180, 270];

/** The Shape pick: what the outline is now, then what it can become. */
function shapeOptions(vp: PlotViewport): string {
  const shaped = vp.clip.kind === "polygon";
  const items: [string, string][] = [
    ["rect", "Rectangle"],
    ...(shaped ? [["shape", "Own shape"] as [string, string]] : []),
    ["draw", "Draw a shape"],
    ["notch-top-left", "Notch top left"],
    ["notch-top-right", "Notch top right"],
    ["notch-bottom-right", "Notch bottom right"],
    ["notch-bottom-left", "Notch bottom left"],
  ];
  const now = shaped ? "shape" : "rect";
  return items.map(([value, label]) => `<option value="${value}"${value === now ? " selected" : ""}${value === "shape" ? " disabled" : ""}>${label}</option>`).join("");
}

export function viewportCardHtml(host: CardHost, sheet: Sheet, vp: PlotViewport): string {
  const closets = host.closets ?? [];
  const stored = sheet.enlargedPlans?.find((plan) => plan.id === vp.id);
  const closetOptions = [`<option value="">None</option>`, ...closets.map((closet) => `<option value="${esc(closet.id)}"${closet.id === stored?.closetId ? " selected" : ""}>${esc(closetLabel(riserCloset(closet)))}</option>`)].join("");
  const scaled = planScaleOf(sheet) !== null;
  const now = stored?.paperInPerWorldIn ?? 0;
  const scaleOptions = scaled
    ? viewportScaleChoices().map((choice) => `<option value="${choice.paperInPerWorldIn}"${Math.abs(choice.paperInPerWorldIn - now) < 1e-9 ? " selected" : ""}>${esc(choice.label)}</option>`).join("")
    : `<option value="">Set the plan's scale first</option>`;
  const turns = TURNS.includes(vp.rotationDeg) ? TURNS : [...TURNS, vp.rotationDeg].sort((a, b) => a - b);
  const turnOptions = turns.map((deg) => `<option value="${deg}"${deg === vp.rotationDeg ? " selected" : ""}>${deg}°</option>`).join("");
  const locked = vp.locked ? " disabled" : "";
  const layers = (host.layers ?? [])
    .map((layer) => `<label class="viewport-card-layer"><input type="checkbox" data-viewport-layer="${esc(layer.id)}"${vp.hiddenLayerIds.includes(layer.id) ? "" : " checked"}>${esc(layer.name)}</label>`)
    .join("");
  // A view on the right half opens its card leftward, so it stays on the paper.
  const right = vp.frame.xIn + vp.frame.widthIn / 2 > sheet.template.paper.widthIn / 2 ? " is-right" : "";
  return `<div class="enlarged-plan-card${right}" data-enlarged-card>
    <label>Name<input data-enlarged-name type="text" value="${esc(vp.title)}" placeholder="MDF (120)" maxlength="60"></label>
    ${closets.length ? `<label>Closet<select data-enlarged-closet>${closetOptions}</select></label>` : ""}
    <label>Scale<select data-enlarged-scale${scaled && !vp.locked ? "" : " disabled"}${vp.locked ? ' title="Unlock the view to change its scale"' : ""}>${scaleOptions}</select></label>
    <label>Turn<select data-viewport-turn${locked}>${turnOptions}</select></label>
    <label>Callout<select data-view-callout title="A box or cloud on the main plan around what this view shows, tagged ${esc(calloutTag(sheet, vp))}">${(
      [
        ["", "None"],
        ["box", "Box"],
        ["cloud", "Cloud"],
      ] as const
    )
      .map(([value, label]) => `<option value="${value}"${(vp.callout ?? "") === value ? " selected" : ""}>${label}</option>`)
      .join("")}</select></label>
    <label>Shape<select data-view-shape title="The outline of the view">${shapeOptions(vp)}</select></label>
    <div class="viewport-card-buttons">
      <button type="button" class="viewport-card-button${vp.locked ? " is-on" : ""}" data-viewport-lock aria-pressed="${vp.locked}" title="${vp.locked ? "Unlock the scale" : "Lock the scale"}">${icon(vp.locked ? "lock" : "unlock", 14)}<span>${vp.locked ? "Locked" : "Lock"}</span></button>
      <button type="button" class="viewport-card-button" data-viewport-pan${locked} title="Drag inside the view to slide the plan">${icon("move", 14)}<span>Pan</span></button>
      ${layers ? `<details class="viewport-card-layers"><summary class="viewport-card-button">${icon("layers", 14)}<span>Layers</span></summary><div class="viewport-card-layer-list">${layers}</div></details>` : ""}
      <button type="button" class="enlarged-plan-delete" data-enlarged-delete title="Delete this view">${icon("trash", 14)}<span>Delete</span></button>
    </div>
  </div>`;
}
