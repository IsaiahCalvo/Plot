import "../styles/tool-sets.css";
import { defaultStroke } from "../document/shapes.ts";
import { TEXT_BACKGROUNDS, parseTextBackground } from "../document/text-background.ts";
import { DEFAULT_TEXT_SIZE_PT, parseTextSize, textSizeChoices } from "../document/text-size.ts";
import { FILL_TOOLS, isPaintTool, paintForTool, QUICK_COLORS, withToolPaint, type PaintTool, type ToolPaint } from "../document/tool-settings.ts";
import { fillRowsFor } from "./fill-style-panel.ts";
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

const DASH_CHOICES = [
  { key: "solid", label: "Solid" },
  { key: "dash", label: "Dashed" },
  { key: "dashdot", label: "Dash-dot" },
] as const;

function dashKeyOf(dash: readonly number[]): string {
  if (dash.length === 0) return "solid";
  return dash.length >= 4 ? "dashdot" : "dash";
}

/** Survey's quick style row: a few colors to tap, and one to pick. */
function colorRowHtml(tool: PaintTool, color: string): string {
  const { esc, row } = ppKit;
  installSwatchKeys();
  // Round swatches in one radio group (swatch-picker.ts, UI audit 20).
  const quick = swatchGroupHtml({ label: "Color", swatches: QUICK_COLORS, current: color, attrsOf: (c) => `data-next-paint="color" data-value="${c.value}" data-tool="${tool}"`, cls: "paint-swatch" });
  const custom = QUICK_COLORS.some((c) => c.value === color.toLowerCase()) ? "" : " is-on";
  // More colors open the same picker every Fill and Outline swatch opens (color-popover.ts).
  const pct = String(Math.round((paintForTool(toolSettings(), tool).stroke.opacity ?? 1) * 100));
  const picker = `<button type="button" class="paint-swatch is-custom${custom}" data-fs-swatch="line" data-fs-tool="${tool}" data-fs-color="${esc(color)}" data-fs-opacity="${pct}" title="More colors" aria-label="More colors" style="--swatch:${esc(color)}"></button>`;
  return row("Color", `<div class="paint-swatches">${quick}${picker}</div>`);
}

export function nextPaintRowsHtml(tool: string): string {
  if (!isPaintTool(tool)) return "";
  const { row, selectBox, weightOptions } = ppKit;
  const paint = paintForTool(toolSettings(), tool);
  const stroke = paint.stroke;
  const weights = selectBox(`data-next-paint="weight" data-tool="${tool}"`, weightOptions(stroke.weightIn), "Stroke weight");
  const dashes = selectBox(
    `data-next-paint="dash" data-tool="${tool}"`,
    DASH_CHOICES.map((d) => ({ value: d.key, label: d.label, on: dashKeyOf(stroke.dash) === d.key })),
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
  return `${colorRowHtml(tool, stroke.color)}${row("Stroke", weights)}${row("Dash", dashes)}${fill}${size}${background}`;
}

/** The new paint for `tool` after he changes one field. Null when the value makes no sense. */
export function paintAfterEdit(paint: ToolPaint, field: string, value: string): ToolPaint | null {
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
  if (next) setToolSettings(withToolPaint(settings, tool, next));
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
