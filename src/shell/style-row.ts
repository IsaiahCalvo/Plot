import { bumpLevel, withCloudBump } from "../document/cloud-bump.ts";
import { weightPt } from "../document/line-weight.ts";
import { startingEnds } from "../document/line-ends.ts";
import { layerColor, LAYER_SHAPES } from "../document/layers.ts";
import { DEFAULT_TEXT_SIZE_PT, textRowOf, textSizeChoices } from "../document/text-size.ts";
import { FILL_TOOLS, isPaintTool, newTextRow, paintForTool, paintToolOf, quickColorsFor, type PaintTool, type ToolPaint } from "../document/tool-settings.ts";
import { editDesk } from "../sheet/edit-command.ts";
import { toolSettings } from "../sheet/tool-settings-client.ts";
import { installFillStyleListeners } from "./fill-style-bind.ts";
import { icon } from "./icons.ts";
import { bumpFieldHtml, endsPillHtml, headPillHtml, linePillHtml, penPillHtml, type LineFacts } from "./line-card.ts";
import { repaintApp } from "./contracts.ts";
import { CALLOUT_WORDS_INK } from "../document/word-marks.ts";
import { lookAttr, lookOf, sampleKind, toolStyleKey } from "./style-swatch.ts";
import { customOn, installSwatchKeys, swatchGroupHtml } from "./swatch-picker.ts";
import { installToolPaintListeners } from "./tool-paint-panel.ts";
import { textAlignButtonHtml, type TextAlignFacts } from "./text-align-card.ts";
import { boldButtonHtml, markButtonsHtml } from "./text-side.ts";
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

/** Survey's Aa: the Text and Callout row shows the words' settings in place of the box's. */
let wordsShown = false;
let wordsBound = false;

function bindWordsButton(): void {
  if (wordsBound || typeof document === "undefined") return;
  wordsBound = true;
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-words-row]")) return;
    wordsShown = !wordsShown;
    repaintApp.peek()?.();
  });
}

/** For tests: the row starts on the box's settings. */
export function showWordsRow(on: boolean): void {
  wordsShown = on;
}

export function styleRowHtml(armed: string): string {
  const tool = paintToolOf(armed);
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
    ...(tool === "callout" ? { head: paint.head ?? "solid" as const } : {}),
    ...(tool === "pen" || tool === "highlighter" ? { pen: paint.pen ?? "basic" as const } : {}),
    filled: fills !== null && fills[0]!.kind !== "none",
  };
  const target = `data-fs-tool="${tool}"`;
  const fill = look.fill && look.fill.color !== "none" ? `;--ring-fill:${look.fill.color}` : "";
  const quick = quickColorsFor(tool);
  if (quick) installToolPaintListeners();
  const own = !byColor && (quick?.some((c) => c.value === color.toLowerCase()) ?? false);
  // Survey's three discs and the one that opens every color. Always the rainbow with a plus; its middle takes the color when none of the three is on.
  const dots = quick
    ? `${swatchGroupHtml({ label: "Color", swatches: quick, current: byColor ? null : color, attrsOf: (c) => `data-next-paint="color" data-value="${c.value}" data-tool="${tool}"`, groupCls: "quick-dots" })}<button type="button" class="quick-custom${own ? "" : customOn(color)}" data-fs-swatch="line" ${target} data-fs-color="${color}" data-fs-opacity="${facts.pct}"${byColor ? " data-fs-by-layer" : ""} ${lookAttr(look)} aria-haspopup="dialog" ${tipAttrs("Custom color", null)} style="--swatch:${color}">${icon("plus", 10)}</button>`
    : "";
  const ring = quick ? dots : `<button type="button" class="style-ring${fills ? "" : " is-disc"}" data-fs-swatch="line" ${target} data-fs-color="${color}" data-fs-opacity="${facts.pct}"${byColor ? " data-fs-by-layer" : ""} ${lookAttr(look)} aria-haspopup="dialog" ${tipAttrs(tool === "text" ? "Text color" : "Color", null)} style="--swatch:${color}${fill}"></button>`;
  const words = tool === "text" || tool === "callout";
  if (words) bindWordsButton();
  const card = (html: string): string => `<div class="command-card style-row" data-style-row role="group" aria-label="Settings">${html}</div>`;
  if (words && wordsShown) return card(wordsHtml(tool, paint, color));
  const bump = tool === "cloud" || style === "cloud"
    ? `<label class="set-bump" ${tipAttrs("Cloud bump size", null).replace(/ ?aria-label="[^"]*"/, "")}>Bump${bumpFieldHtml(bumpLevel(withCloudBump(stroke)), target)}</label>`
    : "";
  return card(`${ring}${RULE}${facts.pen ? penPillHtml(facts, target) : ""}${noLine(tool, paint) ? "" : linePillHtml("weight", facts, target)}${linePillHtml("opacity", facts, target)}${NO_STYLE.includes(tool) || noLine(tool, paint) ? "" : linePillHtml("style", facts, target)}${bump}${ends ? endsPillHtml(facts, target) : ""}${facts.head ? headPillHtml(facts, target) : ""}${tool === "polyline" ? curveButtonHtml(paint.curve === true, target) : ""}${words ? `${backgroundPillHtml(tool, paint)}${RULE}${aaButtonHtml(false)}` : ""}`);
}

function aaButtonHtml(on: boolean): string {
  const tip = tipAttrs(on ? "Hide text formatting" : "Text formatting", null).replace(/aria-label="[^"]*"/, 'aria-label="Edit text"');
  return `<button type="button" class="row-aa${on ? " is-on" : ""}" data-words-row aria-pressed="${on}" ${tip}>Aa</button>`;
}

/** Survey's Curve switch on the Polyline. */
function curveButtonHtml(on: boolean, target: string): string {
  const tip = tipAttrs(on ? "Curve on: bends through each corner" : "Curve off: straight sides", null).replace(/aria-label="[^"]*"/, 'aria-label="Curve"');
  return `<button type="button" role="switch" class="set-pill is-curve${on ? " is-on" : ""}" data-fs-curve ${target} aria-checked="${on}" ${tip}>${icon("curveSwitch", 14)}<span class="set-pill-word">Curve</span></button>`;
}

/** What sits behind the words. */
function backgroundPillHtml(tool: PaintTool, paint: ToolPaint): string {
  const now = paint.background ?? "border";
  const options = TEXT_BACKGROUNDS.map((choice) => `<option value="${choice.value}"${choice.value === now ? " selected" : ""}>${choice.label}</option>`).join("");
  return `<label class="set-pill is-size" ${tipAttrs("Background", null)}><select data-next-paint="background" data-tool="${tool}" aria-label="Background">${options}</select>${icon("caret", 10)}</label>`;
}

/** The words' own settings, in Survey's order: color, size, how they are marked, where they sit in the box. */
function wordsHtml(tool: "text" | "callout", paint: ToolPaint, line: string): string {
  const target = `data-fs-tool="${tool}"`;
  const color = paint.ink ?? (tool === "text" ? line : CALLOUT_WORDS_INK);
  const quick = quickColorsFor("pen")!;
  const own = quick.some((c) => c.value === color.toLowerCase());
  const btn = "dock-btn sel-bar-btn row-btn";
  const align = paint.align ?? "left";
  const valign = newTextRow(tool, paint);
  // The next box has no height yet, so every spot can be picked.
  const spot: TextAlignFacts = { side: align, row: textRowOf({ kind: tool, align, ...(valign ? { valign } : {}) }), room: true };
  return `<span class="row-word">Text</span>${swatchGroupHtml({ label: "Text color", swatches: quick, current: color, attrsOf: (c) => `data-fs-ink="${c.value}" ${target}`, groupCls: "quick-dots" })}<button type="button" class="quick-custom${own ? "" : customOn(color)}" data-fs-swatch="words" ${target} data-fs-color="${color}" aria-haspopup="dialog" ${tipAttrs("Custom color", null)} style="--swatch:${color}">${icon("plus", 10)}</button>${RULE}${sizePillHtml(tool, paint.sizePt ?? DEFAULT_TEXT_SIZE_PT)}${RULE}${boldButtonHtml(paint.bold === true, btn, `${target} data-fs-weight="${paint.bold ? "regular" : "bold"}"`)}${markButtonsHtml(paint, btn, (mark) => `${target} data-fs-mark="${mark}"`)}${RULE}${textAlignButtonHtml(spot, "row", btn, target)}${RULE}${aaButtonHtml(true)}`;
}

function sizePillHtml(tool: PaintTool, sizePt: number): string {
  const options = textSizeChoices(sizePt).map((choice) => `<option value="${choice.value}"${choice.on ? " selected" : ""}>${choice.label}</option>`).join("");
  return `<label class="set-pill is-size" ${tipAttrs("Text size", null)}><select data-next-paint="size" data-tool="${tool}" aria-label="Text size">${options}</select>${icon("caret", 10)}</label>`;
}

