import { bumpLevel, withCloudBump } from "../document/cloud-bump.ts";
import { weightPt } from "../document/line-weight.ts";
import { startingEnds } from "../document/line-ends.ts";
import { layerColor, LAYER_SHAPES } from "../document/layers.ts";
import { DEFAULT_TEXT_SIZE_PT, textSizeChoices } from "../document/text-size.ts";
import { FILL_TOOLS, isPaintTool, paintForTool, quickColorsFor, type PaintTool, type ToolPaint } from "../document/tool-settings.ts";
import { editDesk } from "../sheet/edit-command.ts";
import { toolSettings } from "../sheet/tool-settings-client.ts";
import { installFillStyleListeners } from "./fill-style-bind.ts";
import { icon } from "./icons.ts";
import { bumpFieldHtml, endsPillHtml, linePillHtml, type LineFacts } from "./line-card.ts";
import { lookAttr, lookOf, sampleKind, toolStyleKey } from "./style-swatch.ts";
import { installSwatchKeys, swatchGroupHtml } from "./swatch-picker.ts";
import { installToolPaintListeners } from "./tool-paint-panel.ts";
import { boldButtonHtml, nextSide, sideButtonHtml } from "./text-side.ts";
import { hasBorder, TEXT_BACKGROUNDS } from "../document/text-background.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * The armed tool's settings, in the card above the tools: Survey's second tool
 * row (AppShell.jsx), in its order: color, width, opacity, line style. Words
 * tools add their size.
 */

/** The tools whose next annotation can have a cloud for a border. */
export const CLOUD_BORDER_TOOLS: readonly PaintTool[] = ["rectangle", "circle", "polygon", "text", "callout"];
/** Ink has no line style. */
const NO_STYLE: readonly PaintTool[] = ["pen", "highlighter", "freehand"];
/** A Text box with no border has no line to weigh or style. A Callout always has its leader. */
const noLine = (tool: PaintTool, paint: ToolPaint): boolean => tool === "text" && !hasBorder(paint.background);

const RULE = `<span class="seg-rule" aria-hidden="true"></span>`;

export function styleRowHtml(tool: string): string {
  // A hatch is its fill alone: the panel sets that.
  if (!isPaintTool(tool) || tool === "hatch") return "";
  installFillStyleListeners();
  installSwatchKeys();
  const paint = paintForTool(toolSettings(), tool);
  const { stroke } = paint;
  const byColor = stroke.byLayer?.color === true;
  const color = byColor ? layerColor(LAYER_SHAPES, editDesk()?.document.layers) : stroke.color;
  const style = paint.border === "cloud" && CLOUD_BORDER_TOOLS.includes(tool) ? "cloud" : toolStyleKey(tool, stroke.dash);
  const fills = FILL_TOOLS.includes(tool) ? [paint.fill ?? { kind: "none" as const }] : null;
  const look = lookOf(sampleKind(tool), [{ ...stroke, color }], [style], fills);
  const ends = paint.ends ?? startingEnds(tool);
  const facts: LineFacts = {
    ...(ends ? { ends } : {}),
    pt: weightPt(stroke.weightIn),
    pct: Math.round((stroke.opacity ?? 1) * 100),
    style,
    color,
    byLayer: { weight: stroke.byLayer?.weight === true, dash: stroke.byLayer?.dash === true },
    canCloud: tool === "cloud" || CLOUD_BORDER_TOOLS.includes(tool),
    onlyCloud: tool === "cloud",
    filled: fills !== null && fills[0]!.kind !== "none",
  };
  const target = `data-fs-tool="${tool}"`;
  const fill = look.fill && look.fill.color !== "none" ? `;--ring-fill:${look.fill.color}` : "";
  const quick = quickColorsFor(tool);
  if (quick) installToolPaintListeners();
  const own = !byColor && (quick?.some((c) => c.value === color.toLowerCase()) ?? false);
  // Survey's three discs and the one that opens every color. It wears the check when none of the three is on.
  const dots = quick
    ? `${swatchGroupHtml({ label: "Color", swatches: quick, current: byColor ? null : color, attrsOf: (c) => `data-next-paint="color" data-value="${c.value}" data-tool="${tool}"`, groupCls: "quick-dots" })}<button type="button" class="quick-custom${own ? "" : " is-on"}" data-fs-swatch="line" ${target} data-fs-color="${color}" data-fs-opacity="${facts.pct}"${byColor ? " data-fs-by-layer" : ""} ${lookAttr(look)} aria-haspopup="dialog" ${tipAttrs("Custom color", null)} style="--swatch:${color}">${icon(own ? "plus" : "check", 10)}</button>`
    : "";
  const ring = quick ? dots : `<button type="button" class="style-ring${fills ? "" : " is-disc"}" data-fs-swatch="line" ${target} data-fs-color="${color}" data-fs-opacity="${facts.pct}"${byColor ? " data-fs-by-layer" : ""} ${lookAttr(look)} aria-haspopup="dialog" ${tipAttrs(tool === "text" ? "Text color" : "Color", null)} style="--swatch:${color}${fill}"></button>`;
  const words = tool === "text" || tool === "callout";
  const size = words ? sizePillHtml(tool, paint.sizePt ?? DEFAULT_TEXT_SIZE_PT) : "";
  const bump = tool === "cloud" || style === "cloud"
    ? `<label class="set-bump" ${tipAttrs("Cloud bump size", null).replace(/ ?aria-label="[^"]*"/, "")}>Bump${bumpFieldHtml(bumpLevel(withCloudBump(stroke)), target)}</label>`
    : "";
  return `<div class="command-card style-row" data-style-row role="group" aria-label="Settings">${ring}${RULE}${noLine(tool, paint) ? "" : linePillHtml("weight", facts, target)}${linePillHtml("opacity", facts, target)}${NO_STYLE.includes(tool) || noLine(tool, paint) ? "" : linePillHtml("style", facts, target)}${bump}${ends ? endsPillHtml(facts, target) : ""}${size}${words ? wordsHtml(tool, paint) : ""}</div>`;
}

/** Bold, the side the words keep to, and what sits behind them. */
function wordsHtml(tool: PaintTool, paint: ToolPaint): string {
  const now = paint.background ?? "border";
  const options = TEXT_BACKGROUNDS.map((choice) => `<option value="${choice.value}"${choice.value === now ? " selected" : ""}>${choice.label}</option>`).join("");
  const side = paint.align ?? "left";
  const target = `data-fs-tool="${tool}"`;
  return `${boldButtonHtml(paint.bold === true, "dock-btn sel-bar-btn row-btn", `${target} data-fs-weight="${paint.bold ? "regular" : "bold"}"`)}${sideButtonHtml(side, "dock-btn sel-bar-btn row-btn", `${target} data-fs-align="${nextSide(side)}"`)}<label class="set-pill is-size" ${tipAttrs("Background", null)}><select data-next-paint="background" data-tool="${tool}" aria-label="Background">${options}</select>${icon("caret", 10)}</label>`;
}

function sizePillHtml(tool: PaintTool, sizePt: number): string {
  const options = textSizeChoices(sizePt).map((choice) => `<option value="${choice.value}"${choice.on ? " selected" : ""}>${choice.label}</option>`).join("");
  return `<label class="set-pill is-size" ${tipAttrs("Text size", null)}><select data-next-paint="size" data-tool="${tool}" aria-label="Text size">${options}</select>${icon("caret", 10)}</label>`;
}

