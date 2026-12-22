import { canFill, fillOf, fillWord, type FillStyle } from "../document/fill-style.ts";
import { HATCH_PATTERNS } from "../document/hatch.ts";
import type { Shape, StrokeStyle } from "../document/shapes.ts";
import { LETTERS_MAX, letterPath } from "../document/letter-line.ts";
import { DASH_PRESETS, dashKeyOf } from "../document/dash-presets.ts";
import { hatchPreviewSvg } from "./fill-type-menu.ts";
import { ppKit } from "./selection-panel.ts";
import { installFillStyleListeners } from "./fill-style-bind.ts";
import type { ByLayerPart } from "../document/layer-style.ts";

/**
 * The Style section's Fill and Outline rows, Rayon's way: a color swatch and
 * a compact type control on one line. Fill is [swatch][None/Solid/pattern ▾],
 * with Scale and Angle on one line under it when the fill is a hatch. Outline
 * is [swatch][weight][dash]. One set of rows serves one Shape, many Shapes and
 * Walls; every change is one `setShapeStyle` step (fill-style-bind.ts).
 */

export const OUTLINE_WEIGHTS: readonly number[] = [0.008, 0.01, 0.012, 0.015, 0.02, 0.03, 0.05];
export const OUTLINE_DASHES = DASH_PRESETS;
/** The weight or dash choice that follows the Layer. */
export const LAYER_CHOICE = "layer";
export { dashKeyOf };

function trim(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** One value when every shape agrees, else null (Mixed). */
function common<T>(values: readonly T[], key: (value: T) => string = String): T | null {
  if (values.length === 0) return null;
  const first = key(values[0]!);
  return values.every((value) => key(value) === first) ? values[0]! : null;
}

/** `opacity` 0 to 1, null when the picks differ: the popover's opacity starts there (UI audit 20). */
export function swatchHtml(which: "fill" | "line", target: string, color: string | null, label: string, off: string, opacity: number | null = 1): string {
  const state = color === null ? "is-mixed" : "";
  const style = color ? ` style="--swatch:${ppKit.esc(color)}"` : "";
  const alpha = opacity === null ? "" : String(Math.round(opacity * 100));
  return `<button type="button" class="fs-swatch ${state}" data-fs-swatch="${which}" ${target} data-fs-color="${ppKit.esc(color ?? "")}" data-fs-opacity="${alpha}" aria-label="${label}" title="${label}"${style} ${off}></button>`;
}

function typeLabelHtml(style: FillStyle | null): string {
  if (!style) return `<span class="fs-type-name">Mixed</span>`;
  const preview = style.kind === "hatch" ? hatchPreviewSvg(style.pattern) : `<span class="fs-type-dot fs-${style.kind}"></span>`;
  return `${preview}<span class="fs-type-name">${ppKit.esc(fillWord(style))}</span>`;
}

/** Fill rows for the shapes that have an inside; "" when none do. */
export function fillRowsHtml(shapes: readonly Shape[]): string {
  const able = shapes.filter(canFill);
  if (able.length === 0) return "";
  return fillRowsFor(able.map(fillOf), `data-fs-ids="${ppKit.esc(able.map((shape) => shape.id).join(","))}"`, ppKit.canEdit() ? "" : "disabled");
}

/** Fill rows for any list of fills; `target` names what they write to (data-fs-ids or data-fs-tool). */
export function fillRowsFor(fills: readonly FillStyle[], target: string, off: string): string {
  installFillStyleListeners();
  // The type reads one name when every pick shares its kind and pattern; color, scale and angle may differ.
  const style = common(fills, (f) => (f.kind === "hatch" ? `hatch:${f.pattern}` : f.kind));
  const colors = fills.filter((f): f is Exclude<FillStyle, { kind: "none" }> => f.kind !== "none").map((f) => f.color);
  const color = fills.every((f) => f.kind === "none") ? "none" : common(colors);
  const swatch = color === "none"
    ? `<button type="button" class="fs-swatch is-none" data-fs-swatch="fill" ${target} data-fs-color="" aria-label="Fill color: none" title="Fill color: none. Pick one to fill it." ${off}></button>`
    : swatchHtml("fill", target, color, "Fill color", off, common(fills.map((f) => (f.kind === "none" ? 1 : (f.opacity ?? 1)))));
  const type = `<button type="button" class="fs-type" data-fs-type ${target} data-fs-now="${ppKit.esc(style ? (style.kind === "hatch" ? style.pattern : style.kind) : "")}" aria-haspopup="listbox" aria-label="Fill type" ${off}>${typeLabelHtml(style)}<svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></button>`;
  const hatches = fills.filter((f): f is Extract<FillStyle, { kind: "hatch" }> => f.kind === "hatch");
  let hatchRow = "";
  if (hatches.length === fills.length) {
    const scale = common(hatches.map((h) => h.scale));
    const angle = common(hatches.map((h) => h.angleDeg));
    const field = (edit: "scale" | "angle", value: number | null, unit: string, label: string) =>
      `<label class="pp-input has-unit"><input type="text" data-kind="${edit === "angle" ? "degrees" : "number"}" inputmode="decimal" spellcheck="false" autocomplete="off" data-fs-${edit} ${target} value="${value === null ? "" : trim(value)}" data-pp-was="${value === null ? "" : trim(value)}" placeholder="${value === null ? "Mixed" : ""}" aria-label="${label}" ${off ? "readonly" : ""} /><span class="pp-unit">${unit}</span></label>`;
    hatchRow = ppKit.row("Hatch", `<div class="pp-pair">${field("scale", scale, "×", "Hatch scale")}${field("angle", angle, "°", "Hatch angle")}</div>`);
  }
  return `${ppKit.row("Fill", `<div class="fs-line">${swatch}${type}</div>`)}${hatchRow}`;
}

/** Outline: color and weight on one line, dash under it, for every picked shape. */
export function outlineRowHtml(shapes: readonly Shape[]): string {
  if (shapes.length === 0) return "";
  const target = `data-fs-ids="${ppKit.esc(shapes.map((shape) => shape.id).join(","))}"`;
  const off = ppKit.canEdit() ? "" : "disabled";
  const outline = outlineRowFor(shapes.map((shape) => shape.stroke), target, off);
  return shapes.every((shape) => letterPath(shape)) ? `${outline}${lettersRowHtml(shapes, target, off)}` : outline;
}

/** Letters set into a line, as —C— marks a cable run (letter-line.ts). Empty is a plain line. */
function lettersRowHtml(shapes: readonly Shape[], target: string, off: string): string {
  const now = common(shapes.map((shape) => shape.stroke.letters ?? ""));
  const value = now ?? "";
  const field = `<label class="pp-input"><input type="text" data-kind="text" spellcheck="false" autocomplete="off" maxlength="${LETTERS_MAX}" data-fs-letters ${target} value="${ppKit.esc(value)}" data-pp-was="${ppKit.esc(value)}" placeholder="${now === null ? "Mixed" : "None, or C, FO"}" aria-label="Letters in the line" ${off ? "readonly" : ""} /></label>`;
  return ppKit.row("Letters", field);
}

export function outlineRowFor(strokes: readonly StrokeStyle[], target: string, off: string): string {
  installFillStyleListeners();
  const color = common(strokes.map((stroke) => stroke.color.toLowerCase()));
  // By layer reads as its own choice only when every pick follows the Layer (layer-style.ts).
  const by = (part: ByLayerPart): boolean => strokes.length > 0 && strokes.every((stroke) => stroke.byLayer?.[part]);
  const weight = by("weight") ? LAYER_CHOICE : common(strokes.map((stroke) => stroke.weightIn), (w) => w.toFixed(4));
  const dash = by("dash") ? LAYER_CHOICE : common(strokes.map((stroke) => dashKeyOf(stroke.dash)));
  const own = typeof weight === "number" ? weight : null;
  const list = own === null || OUTLINE_WEIGHTS.some((w) => Math.abs(w - own) < 5e-4) ? OUTLINE_WEIGHTS : [...OUTLINE_WEIGHTS, own].sort((a, b) => a - b);
  const weights = [
    ...(weight === null ? [{ value: "", label: "Mixed", on: true }] : []),
    { value: LAYER_CHOICE, label: "By layer", on: weight === LAYER_CHOICE },
    ...list.map((w) => ({ value: String(w), label: `${w.toFixed(3)} in`, on: own !== null && Math.abs(w - own) < 5e-4 })),
  ];
  const dashes = [
    ...(dash === null ? [{ value: "", label: "Mixed", on: true }] : []),
    { value: LAYER_CHOICE, label: "By layer", on: dash === LAYER_CHOICE },
    ...OUTLINE_DASHES.map((d) => ({ value: d.key, label: d.label, on: d.key === dash })),
  ];
  const weightBox = ppKit.selectBox(`data-fs-weight ${target} ${off}`, weights, "Outline weight");
  const dashBox = ppKit.selectBox(`data-fs-dash ${target} ${off}`, dashes, "Outline dash");
  // The dash gets its own row: three controls in the 140 px value column cut every label short.
  return `${ppKit.row("Outline", `<div class="fs-line">${swatchHtml("line", target, color, by("color") ? "Outline color: By layer" : "Outline color", `${off}${by("color") ? " data-fs-by-layer" : ""}`, common(strokes.map((stroke) => stroke.opacity ?? 1)))}${weightBox}</div>`)}${ppKit.row("Dash", dashBox)}`;
}

/** Both, as the Style section shows them. */
export function styleRowsHtml(shapes: readonly Shape[]): string {
  // A hatch region (hatch-fill.ts) is its Fill alone: it has no outline to style.
  // A picture draws no outline either, so its color, weight and dash did nothing.
  const outlined = shapes.filter((shape) => shape.geom.kind !== "image" && !(shape.geom.kind === "polyline" && shape.geom.region === "hatch"));
  return `${fillRowsHtml(shapes)}${outlineRowHtml(outlined)}`;
}

export const HATCH_CHOICES = HATCH_PATTERNS.map((pattern) => ({ name: pattern.name, label: pattern.label }));
