import "../styles/tool-sets.css";
import { bumpLevel, withCloudBump } from "../document/cloud-bump.ts";
import { defaultStroke } from "../document/shapes.ts";
import { TEXT_BACKGROUNDS, parseTextBackground } from "../document/text-background.ts";
import { DEFAULT_TEXT_SIZE_PT, parseTextSize, textSizeChoices } from "../document/text-size.ts";
import { FILL_TOOLS, isPaintTool, paintForTool, paintToolOf, withToolPaint, type PaintTool, type ToolPaint } from "../document/tool-settings.ts";
import { bumpRowHtml, fillRowsFor, LAYER_CHOICE, outlineRowFor } from "./fill-style-panel.ts";
import { layerLine, strokeFromLayer, withByLayerPart } from "../document/layer-style.ts";
import { layerColor, LAYER_SHAPES } from "../document/layers.ts";
import { editDesk } from "../sheet/edit-command.ts";
import { DEFAULT_REGION_FILL } from "../document/hatch-fill.ts";
import { installFillStyleListeners } from "./fill-style-bind.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { dashPattern, ppKit } from "./selection-panel.ts";
import { CLOUD_BORDER_TOOLS } from "./style-row.ts";
import { lookOf, sampleKind, toolStyleKey } from "./style-swatch.ts";

/**
 * "Next shape" in the right panel while a drawing tool is armed: the color,
 * weight, dash (and for text, the background) that tool draws with. Each tool
 * keeps its own, as Survey's tools do, and Plot keeps them across jobs.
 *
 * The fields write straight to the tool settings; `main.ts` watches them and
 * hands the armed tool's paint to the desk.
 */

/** What the settings row above the tools has no room for: the fill's type, a text box's size and background. */
export function nextPaintRowsHtml(armed: string): string {
  const tool = paintToolOf(armed);
  if (!isPaintTool(tool)) return "";
  const { row, selectBox } = ppKit;
  const paint = paintForTool(toolSettings(), tool);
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
  installFillStyleListeners();
  const target = `data-fs-tool="${tool}"`;
  // Hatch lays a Fill and nothing else: no outline to color, weigh or dash.
  if (tool === "hatch") return fillRowsFor([paint.fill ?? DEFAULT_REGION_FILL], target, "");
  const color = paint.stroke.byLayer?.color ? layerColor(LAYER_SHAPES, editDesk()?.document.layers) : paint.stroke.color;
  const stroke = { ...paint.stroke, color };
  const cloud = CLOUD_BORDER_TOOLS.includes(tool);
  const styles = [cloud && paint.border === "cloud" ? "cloud" : toolStyleKey(tool, stroke.dash)];
  const fills = FILL_TOOLS.includes(tool) ? [paint.fill ?? { kind: "none" as const }] : null;
  const look = lookOf(sampleKind(tool), [stroke], styles, fills);
  return `${fills ? fillRowsFor(fills, target, "", look) : ""}${outlineRowFor([stroke], target, "", { styles, canCloud: cloud || tool === "cloud", onlyCloud: tool === "cloud", look })}${tool === "cloud" || styles[0] === "cloud" ? bumpRowHtml(bumpLevel(withCloudBump(stroke)), target, "") : ""}${size}${background}`;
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
