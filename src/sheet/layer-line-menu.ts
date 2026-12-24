import { isBuiltinLayer, LAYER_SHAPES, type Layer } from "../document/layers.ts";
import { cleanLayerWeight } from "../document/layer-style.ts";
import { weightLabel } from "../document/line-weight.ts";
import { DASH_PRESETS, dashKeyOf } from "../document/dash-presets.ts";
import type { PlotDocument } from "../document/model.ts";
import { outlineWeights } from "../shell/fill-style-panel.ts";
import { ppKit } from "../shell/selection-panel.ts";
import { runLayer } from "./layers-menu.ts";

/**
 * Rayon's layer styles in the Layers panel's row menu: the line weight and dash an
 * outline set By layer takes (its color is the Layer's pill). Shown on a Layer that
 * annotations can sit on: Annotations, a Layer you made, or one that holds any.
 */

function holdsShapes(document: PlotDocument, layerId: string): boolean {
  return document.sections.some((section) => section.sheets.some((sheet) => sheet.shapes.some((shape) => shape.layerId === layerId)));
}

export function layerLineHtml(document: PlotDocument, layer: Layer): string {
  if (layer.id !== LAYER_SHAPES && isBuiltinLayer(layer.id) && !holdsShapes(document, layer.id)) return "";
  const weight = cleanLayerWeight(layer.weightIn);
  const choices = outlineWeights();
  const list = weight === undefined || choices.some((w) => Math.abs(w - weight) < 5e-4) ? choices : [...choices, weight].sort((a, b) => a - b);
  const weights = [
    { value: "", label: "Default", on: weight === undefined },
    ...list.map((w) => ({ value: String(w), label: weightLabel(w), on: weight !== undefined && Math.abs(w - weight) < 5e-4 })),
  ];
  const dash = dashKeyOf(layer.dash ?? []);
  const dashes = DASH_PRESETS.map((d) => ({ value: d.key, label: d.label, on: d.key === dash }));
  return `<div class="layer-line" data-layer-line-row>
      <span class="layer-opacity-label">Line</span>
      <div class="layer-line-boxes">
        ${ppKit.selectBox(`data-layer-weight="${ppKit.esc(layer.id)}"`, weights, `Line weight of ${layer.name}`)}
        ${ppKit.selectBox(`data-layer-dash="${ppKit.esc(layer.id)}"`, dashes, `Dash of ${layer.name}`)}
      </div>
    </div>`;
}

/** Each pick is one step: the Layer's line, and every By layer outline on it with it. */
export function bindLayerLine(menu: HTMLElement, layer: Layer): void {
  menu.querySelector<HTMLSelectElement>("[data-layer-weight]")?.addEventListener("change", (event) => {
    const value = (event.target as HTMLSelectElement).value;
    runLayer({ type: "setLayerLine", layerId: layer.id, weightIn: value ? Number(value) : null }, value ? `${layer.name} line at ${weightLabel(Number(value))}` : `${layer.name} line at the default weight`);
  });
  menu.querySelector<HTMLSelectElement>("[data-layer-dash]")?.addEventListener("change", (event) => {
    const preset = DASH_PRESETS.find((d) => d.key === (event.target as HTMLSelectElement).value);
    if (preset) runLayer({ type: "setLayerLine", layerId: layer.id, dash: preset.dash.length ? preset.dash : null }, `${layer.name} line: ${preset.label}`);
  });
}
