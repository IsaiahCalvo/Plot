import { closetLabelIn, riserCloset } from "../document/closets.ts";
import type { Closet } from "../document/links/types.ts";
import type { Sheet } from "../document/sheet.ts";
import { planScaleOf } from "../document/enlarged-plans.ts";
import { viewportScaleChoices, viewShows, type PlotViewport } from "../document/viewports.ts";
import { shapeBox } from "../document/shapes.ts";
import { icon } from "../shell/icons.ts";
import { calloutTag } from "../document/view-callout.ts";
import { fadesLayer } from "../document/layer-fade.ts";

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
  readonly devices?: readonly { readonly layerId: string; readonly placement: { readonly kind: string; readonly sheetId?: string; readonly xIn?: number; readonly yIn?: number } }[];
};

/**
 * The Layers with something inside this view (control sweep 3): its Devices, Shapes, routes and floor plan.
 * The card lists these first; the rest wait under a fold, so 23 empty Layers do not bury the few that matter.
 */
export function layersInView(host: CardHost, sheet: Sheet, vp: PlotViewport): Set<string> {
  const out = new Set<string>();
  if (sheet.viewport.underlay) out.add(sheet.viewport.underlay.layerId);
  for (const device of host.devices ?? []) {
    const at = device.placement;
    if (at.kind === "placed" && at.sheetId === sheet.id && viewShows(vp, { xIn: at.xIn ?? 0, yIn: at.yIn ?? 0 })) out.add(device.layerId);
  }
  for (const shape of sheet.shapes) {
    if (out.has(shape.layerId)) continue;
    const box = shapeBox(shape);
    const corners = [0, 0.5, 1].flatMap((fx) => [0, 0.5, 1].map((fy) => ({ xIn: box.xIn + box.widthIn * fx, yIn: box.yIn + box.heightIn * fy })));
    if (corners.some((point) => viewShows(vp, point))) out.add(shape.layerId);
  }
  for (const pathway of sheet.pathways ?? []) if (pathway.points.some((point) => viewShows(vp, point))) out.add(pathway.layerId);
  return out;
}

const TURNS = [0, 90, 180, 270];

/** Rayon's view override steps. "Own" leaves the Layer at the opacity the Layers panel gives it. */
export const VIEW_OPACITY_STEPS = [100, 75, 50, 25, 10] as const;

/** How many Layers this view hides or fades: what "Clear this view's changes" takes off. */
export function viewOverrideCount(vp: Pick<PlotViewport, "hiddenLayerIds" | "layerOpacity">): number {
  return new Set([...vp.hiddenLayerIds, ...Object.keys(vp.layerOpacity)]).size;
}

/** The Layers button's words: "Layers", "Layers · 2 hidden", "Layers · 1 hidden, 3 faded". */
function layersWords(vp: PlotViewport): string {
  const hidden = vp.hiddenLayerIds.length;
  const faded = Object.values(vp.layerOpacity).filter((value) => value < 1).length;
  const parts = [hidden ? `${hidden} hidden` : "", faded ? `${faded} faded` : ""].filter(Boolean);
  return parts.length ? `Layers · ${parts.join(", ")}` : "Layers";
}

/** One Layer's opacity in this view: its own, or a step that takes its place here only. */
function opacityPick(layer: { readonly id: string; readonly name: string }, vp: PlotViewport, hidden: boolean): string {
  const set = vp.layerOpacity[layer.id];
  const now = set === undefined ? "" : String(Math.round(set * 100));
  const steps = VIEW_OPACITY_STEPS.map(String);
  const values = now && !steps.includes(now) ? [...steps, now].sort((a, b) => Number(b) - Number(a)) : steps;
  const options = [`<option value=""${now ? "" : " selected"}>Own</option>`, ...values.map((value) => `<option value="${value}"${value === now ? " selected" : ""}>${value}%</option>`)].join("");
  return `<select class="viewport-card-layer-fade" data-viewport-fade="${esc(layer.id)}" aria-label="${esc(layer.name)} opacity in this view"${hidden ? ' disabled title="Show the Layer to set its opacity"' : ' title="Opacity in this view only. Own uses the Layer\'s opacity."'}>${options}</select>`;
}

/** The view whose Layers fold stays open across repaints (the view menu's "Hide or fade Layers in this view…" opens it). */
export const layersFold = { openFor: null as string | null };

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
  const closetOptions = [`<option value="">None</option>`, ...closets.map((closet) => `<option value="${esc(closet.id)}"${closet.id === stored?.closetId ? " selected" : ""}>${esc(closetLabelIn(riserCloset(closet), closets))}</option>`)].join("");
  const scaled = planScaleOf(sheet) !== null;
  const now = stored?.paperInPerWorldIn ?? 0;
  const scaleOptions = scaled
    ? viewportScaleChoices().map((choice) => `<option value="${choice.paperInPerWorldIn}"${Math.abs(choice.paperInPerWorldIn - now) < 1e-9 ? " selected" : ""}>${esc(choice.label)}</option>`).join("")
    : `<option value="">Set the plan's scale first</option>`;
  const turns = TURNS.includes(vp.rotationDeg) ? TURNS : [...TURNS, vp.rotationDeg].sort((a, b) => a - b);
  const turnOptions = turns.map((deg) => `<option value="${deg}"${deg === vp.rotationDeg ? " selected" : ""}>${deg}°</option>`).join("");
  const locked = vp.locked ? " disabled" : "";
  const box = (layer: { readonly id: string; readonly name: string }): string => {
    const hidden = vp.hiddenLayerIds.includes(layer.id);
    return `<div class="viewport-card-layer${layer.id in vp.layerOpacity ? " is-overridden" : ""}"><label class="viewport-card-layer-name"><input type="checkbox" data-viewport-layer="${esc(layer.id)}"${hidden ? "" : " checked"}>${esc(layer.name)}</label>${fadesLayer(layer.id) ? opacityPick(layer, vp, hidden) : ""}</div>`;
  };
  const used = layersInView(host, sheet, vp);
  const all = host.layers ?? [];
  // A Layer he hid or faded in this view stays in reach, content or not.
  const shown = all.filter((layer) => used.has(layer.id) || vp.hiddenLayerIds.includes(layer.id) || layer.id in vp.layerOpacity);
  const overrides = viewOverrideCount(vp);
  const rest = all.filter((layer) => !shown.includes(layer));
  const empty = shown.length === 0 ? `<p class="viewport-card-layer-none">Nothing in this view yet.</p>` : "";
  const fold = rest.length ? `<details class="viewport-card-layer-more"><summary>Show all (${rest.length} empty)</summary>${rest.map(box).join("")}</details>` : "";
  const reset = overrides ? `<button type="button" class="viewport-card-layer-reset" data-viewport-layers-reset title="Show every Layer at its own opacity in this view">Clear this view's changes</button>` : "";
  const layers = all.length ? `${empty}${shown.map(box).join("")}${fold}${reset}` : "";
  // A view on the right half opens its card leftward, so it stays on the paper.
  const right = vp.frame.xIn + vp.frame.widthIn / 2 > sheet.template.paper.widthIn / 2 ? " is-right" : "";
  return `<div class="enlarged-plan-card${right}" data-enlarged-card>
    <label>Name<input data-enlarged-name data-kind="name" type="text" value="${esc(vp.title)}" placeholder="MDF (120)" maxlength="60"></label>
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
    <label>Annotation<select data-view-shape title="The outline of the view">${shapeOptions(vp)}</select></label>
    <div class="viewport-card-buttons">
      <button type="button" class="viewport-card-button${vp.locked ? " is-on" : ""}" data-viewport-lock aria-pressed="${vp.locked}" title="${vp.locked ? "Unlock the scale" : "Lock the scale"}">${icon(vp.locked ? "lock" : "unlock", 14)}<span>${vp.locked ? "Locked" : "Lock"}</span></button>
      <button type="button" class="viewport-card-button" data-viewport-pan${locked} title="Drag inside the view to slide the plan">${icon("move", 14)}<span>Pan</span></button>
      ${layers ? `<details class="viewport-card-layers" data-viewport-layers${layersFold.openFor === vp.id ? " open" : ""}><summary class="viewport-card-button">${icon("layers", 14)}<span>${layersWords(vp)}</span></summary><div class="viewport-card-layer-list">${layers}</div></details>` : ""}
      <button type="button" class="enlarged-plan-delete" data-enlarged-delete title="Delete this view">${icon("trash", 14)}<span>Delete</span></button>
    </div>
  </div>`;
}
