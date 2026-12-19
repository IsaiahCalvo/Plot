import "../styles/tool-sets.css";
import { defaultStroke } from "../document/shapes.ts";
import { DASH_PRESETS, dashKeyOf } from "../document/dash-presets.ts";
import { TEXT_BACKGROUNDS, parseTextBackground } from "../document/text-background.ts";
import { DEFAULT_TEXT_SIZE_PT, parseTextSize, textSizeChoices } from "../document/text-size.ts";
import { FILL_TOOLS, isPaintTool, paintForTool, QUICK_COLORS, withToolPaint, type PaintTool, type ToolPaint } from "../document/tool-settings.ts";
import { fillRowsFor, LAYER_CHOICE } from "./fill-style-panel.ts";
import { layerLine, strokeFromLayer, withByLayerPart } from "../document/layer-style.ts";
import { layerColor, LAYER_SHAPES } from "../document/layers.ts";
import { editDesk } from "../sheet/edit-command.ts";
import type { StrokeStyle } from "../document/shapes.ts";
import { DEFAULT_REGION_FILL } from "../document/hatch-fill.ts";
import { installFillStyleListeners } from "./fill-style-bind.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { dashPattern, ppKit } from "./selection-panel.ts";
import { installSwatchKeys, swatchGroupHtml } from "./swatch-picker.ts";

/**
 * "Next shape" in the right panel while a drawing tool is armed: the color,
 * weight, dash (and for text, the background) that tool draws with. Each tool
 * keeps its own, as Survey's tools do, and Plot keeps them across jobs.
 *
 * The fields write straight to the tool settings; `main.ts` watches them and
 * hands the armed tool's paint to the desk.
 */

const DASH_CHOICES = DASH_PRESETS;

/** Survey's quick style row: a few colors to tap, and one to pick. */
function colorRowHtml(tool: PaintTool, stroke: StrokeStyle): string {
  const { esc, row } = ppKit;
  installSwatchKeys();
  // By layer shows the Layer's color on the More colors swatch, and no quick color as picked.
  const byColor = stroke.byLayer?.color === true;
  const color = byColor ? layerColor(LAYER_SHAPES, editDesk()?.document.layers) : stroke.color;
  // Round swatches in one radio group (swatch-picker.ts, UI audit 20).
  const quick = swatchGroupHtml({ label: "Color", swatches: QUICK_COLORS, current: byColor ? null : color, attrsOf: (c) => `data-next-paint="color" data-value="${c.value}" data-tool="${tool}"`, cls: "paint-swatch" });
  const custom = !byColor && QUICK_COLORS.some((c) => c.value === color.toLowerCase()) ? "" : " is-on";
  // More colors open the same picker every Fill and Outline swatch opens (color-popover.ts).
  const pct = String(Math.round((paintForTool(toolSettings(), tool).stroke.opacity ?? 1) * 100));
  const picker = `<button type="button" class="paint-swatch is-custom${custom}" data-fs-swatch="line" data-fs-tool="${tool}" data-fs-color="${esc(color)}" data-fs-opacity="${pct}"${byColor ? " data-fs-by-layer" : ""} title="${byColor ? "Color: By layer" : "More colors"}" aria-label="${byColor ? "Color: By layer" : "More colors"}" style="--swatch:${esc(color)}"></button>`;
  return row("Color", `<div class="paint-swatches">${quick}${picker}</div>`);
}

export function nextPaintRowsHtml(tool: string): string {
  if (!isPaintTool(tool)) return "";
  const { row, selectBox, weightOptions } = ppKit;
  const paint = paintForTool(toolSettings(), tool);
  const stroke = paint.stroke;
  const byLayer = (part: "weight" | "dash") => ({ value: LAYER_CHOICE, label: "By layer", on: stroke.byLayer?.[part] === true });
  const own = (on: boolean, part: "weight" | "dash"): boolean => on && stroke.byLayer?.[part] !== true;
  const weights = selectBox(`data-next-paint="weight" data-tool="${tool}"`, [byLayer("weight"), ...weightOptions(stroke.weightIn).map((o) => ({ ...o, on: own(o.on, "weight") }))], "Stroke weight");
  const dashes = selectBox(
    `data-next-paint="dash" data-tool="${tool}"`,
    [byLayer("dash"), ...DASH_CHOICES.map((d) => ({ value: d.key, label: d.label, on: own(dashKeyOf(stroke.dash) === d.key, "dash") }))],
    "Dash",
  );
  const text = tool === "text" || tool === "callout";
  const bgNow = paint.background ?? "border";
  const background = text
    ? row(
        "Background",
        selectBox(`data-next-paint="background" data-tool="${tool}"`, TEXT_BACKGROUNDS.map((b) => ({ value: b.value, label: b.label, on: b.value === bgNow })), "Text background"),
      )
    : "";
  const size = text
    ? row("Size", selectBox(`data-next-paint="size" data-tool="${tool}"`, textSizeChoices(paint.sizePt ?? DEFAULT_TEXT_SIZE_PT), "Text size"))
    : "";
  // Hatch lays a Fill and nothing else: no outline to color, weigh or dash.
  if (tool === "hatch") {
    installFillStyleListeners();
    return fillRowsFor([paint.fill ?? DEFAULT_REGION_FILL], `data-fs-tool="${tool}"`, "");
  }
  const fill = FILL_TOOLS.includes(tool) ? fillRowsFor([paint.fill ?? { kind: "none" }], `data-fs-tool="${tool}"`, "") : "";
  installFillStyleListeners();
  return `${colorRowHtml(tool, stroke)}${row("Stroke", weights)}${row("Dash", dashes)}${fill}${size}${background}`;
}

/** The new paint for `tool` after he changes one field. Null when the value makes no sense. */
export function paintAfterEdit(paint: ToolPaint, field: string, value: string): ToolPaint | null {
  if ((field === "weight" || field === "dash") && value === LAYER_CHOICE) {
    return { ...paint, stroke: { ...paint.stroke, byLayer: withByLayerPart(paint.stroke.byLayer, field, true) } };
  }
  const next = paintAfterOwnValue(paint, field, value);
  if (!next || (field !== "color" && field !== "weight" && field !== "dash")) return next;
  // A value of its own takes that part off the Layer.
  const byLayer = withByLayerPart(next.stroke.byLayer, field, false);
  const { byLayer: _was, ...stroke } = next.stroke;
  return { ...next, stroke: byLayer ? { ...stroke, byLayer } : stroke };
}

function paintAfterOwnValue(paint: ToolPaint, field: string, value: string): ToolPaint | null {
  if (field === "color") {
    return /^#[0-9a-f]{6}$/i.test(value) ? { ...paint, stroke: { ...paint.stroke, color: value.toLowerCase() } } : null;
  }
  if (field === "weight") {
    const weightIn = Number(value);
    try {
      return { ...paint, stroke: defaultStroke({ ...paint.stroke, weightIn }) };
    } catch {
      return null;
    }
  }
  if (field === "dash") {
    const dash = dashPattern(value);
    return dash ? { ...paint, stroke: { ...paint.stroke, dash } } : null;
  }
  if (field === "size") {
    const sizePt = parseTextSize(Number(value));
    return sizePt !== null ? { ...paint, sizePt } : null;
  }
  if (field === "background") {
    const background = parseTextBackground(value);
    return background ? { ...paint, background } : null;
  }
  return null;
}

function editFrom(target: EventTarget | null): void {
  const field = target instanceof HTMLElement ? target.closest<HTMLElement>("[data-next-paint]") : null;
  const tool = field?.dataset.tool;
  const kind = field?.dataset.nextPaint;
  if (!field || !kind || !tool || !isPaintTool(tool)) return;
  const value = field instanceof HTMLInputElement || field instanceof HTMLSelectElement ? field.value : field.dataset.value ?? "";
  const settings = toolSettings();
  const next = paintAfterEdit(paintForTool(settings, tool), kind, value);
  if (next) setToolSettings(withToolPaint(settings, tool, withLayerLine(next)));
}

/** A By layer part takes the Layer's value now too, so the shape being drawn already looks as it will. */
export function withLayerLine(paint: ToolPaint): ToolPaint {
  return { ...paint, stroke: strokeFromLayer(paint.stroke, layerLine(editDesk()?.document.layers, LAYER_SHAPES)) };
}

let installed = false;

/** One set of listeners on the page, so a patched panel keeps working. */
export function installToolPaintListeners(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", (event) => {
    const swatch = event.target instanceof Element ? event.target.closest("button[data-next-paint]") : null;
    if (swatch) editFrom(swatch);
  });
  document.addEventListener("change", (event) => {
    const target = event.target;
    if (target instanceof Element && target.matches("select[data-next-paint], input[data-next-paint]")) editFrom(target);
  });
}
