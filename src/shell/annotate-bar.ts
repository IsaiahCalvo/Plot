import { annotate, annotateModes, annotatePrompt, type AnnotateTool } from "../sheet/annotate-state.ts";
import { chromeState } from "./chrome-state.ts";
import { icon, type IconName } from "./icons.ts";
import { TOOL_FACTS } from "./tool-labels.ts";
import { keyText } from "./keymap.ts";

/**
 * The command bar for Dimension and Measure, on the same cards as every other
 * command (Rayon §4): one argument pill above-left, the mode toggles above-right,
 * the prompt bar with Done below. Dimension adds Rayon's Single / Chained,
 * AutoCAD's Baseline, and Plot's Linear / Aligned; Measure has Survey's
 * Length / Area / Perimeter / Angle, with its icons, and Quick (AutoCAD MEASUREGEOM), Add / Subtract for an Area
 * total, and a Keep as text.
 *
 * `dimension-ui.ts` binds everything here by its `data-annot-*` names and
 * repaints the prompt, the pill and the readout between full renders.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const NOUNS = new Set(["point", "distance", "dimension", "offset", "shape", "done", "text", "first", "corner", "line", "arc", "circle", "words"]);

export function annotatePromptHtml(text: string): string {
  return text
    .split(" ")
    .map((word) => (NOUNS.has(word.toLowerCase().replace(/[^a-z]/g, "")) ? `<b>${esc(word)}</b>` : esc(word)))
    .join(" ");
}

/** Rayon draws these toggles as glyphs, 26 px square, with the word in the tooltip. */
const GLYPHS: Readonly<Record<string, string>> = {
  single: `<path d="M3 7v10M21 7v10M3 12h18"/>`,
  chained: `<path d="M2 7v10M12 7v10M22 7v10M2 12h20"/>`,
  baseline: `<path d="M3 4v16M12 12v8M21 6v14M3 15h9M3 9h18"/>`,
  linear: `<path d="M4 21 20 11"/><path d="M4 3v6M20 3v6M4 6h16"/>`,
  aligned: `<path d="M3 17 15 5"/><path d="M9 21 21 9"/><path d="m3 17 6 4M15 5l6 4"/>`,
  angle: `<path d="M4 20 20 4M4 20h17"/><path d="M13 20a9 9 0 0 0-2.6-6.4"/>`,
  radius: `<circle cx="12" cy="12" r="9"/><path d="M12 12 18.4 5.6"/><circle cx="12" cy="12" r="1" fill="currentColor"/>`,
  diameter: `<circle cx="12" cy="12" r="9"/><path d="M5.6 18.4 18.4 5.6"/>`,
};

function glyph(name: string): string {
  return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name] ?? ""}</svg>`;
}

/** Each Measure mode's tooltip, in a few words. */
const MEASURE_TIPS: Readonly<Record<string, string>> = {
  distance: "Measure a length",
  perimeter: "Measure the way round a shape",
  area: "Measure an area",
  angle: "Measure an angle",
  quick: "Read the gaps around the pointer",
  add: "Add the next area to the total",
  subtract: "Take the next area off the total",
};

/** Survey's icon beside the word, as in its Measure menu. Quick is Plot's own and has none. */
const MEASURE_ICONS: Readonly<Record<string, IconName>> = { distance: "measureLength", area: "measureArea", perimeter: "measurePerimeter", angle: "measureAngle" };

/** The three other kinds of Dimension, each AutoCAD's own command. */
const KIND_TIPS: Readonly<Record<string, string>> = {
  angle: "Angle: click two lines, or set a corner and two points",
  radius: "Radius: click a circle or an arc",
  diameter: "Diameter: click a circle or an arc",
};

function seg(attr: string, label: string, items: readonly [string, string, boolean, string?][]): string {
  const buttons = items
    .map(([value, text, on, key]) => {
      const tipKey = key ? ` data-tip-key="${esc(key)}"` : "";
      const measure = attr === "data-annot-measure";
      const drawn = !measure && GLYPHS[value] !== undefined;
      const face = drawn ? glyph(value) : `${measure && MEASURE_ICONS[value] ? icon(MEASURE_ICONS[value]!) : ""}${esc(text)}`;
      const cls = drawn ? "seg-item is-glyph" : "seg-item";
      const tip = attr === "data-annot-kind" ? (KIND_TIPS[value] ?? text) : attr === "data-annot-measure" || attr === "data-annot-sign" ? (MEASURE_TIPS[value] ?? text) : text;
      return `<button type="button" class="${cls}" ${attr}="${value}" aria-pressed="${on}" aria-label="${esc(text)}" data-tip="${esc(tip)}"${tipKey}>${face}</button>`;
    })
    .join("");
  return `<div class="seg" role="group" aria-label="${esc(label)}">${buttons}</div>`;
}

const RULE = `<span class="seg-rule" aria-hidden="true"></span>`;

function modesHtml(tool: AnnotateTool): string {
  if (tool === "measure") {
    const m = annotateModes.measure;
    const s = annotateModes.areaSign;
    const modes = seg("data-annot-measure", "Measure", [
      ["distance", "Length", m === "distance", keyText("measure-length")],
      ["area", "Area", m === "area", keyText("measure-area")],
      ["perimeter", "Perimeter", m === "perimeter", keyText("measure-perimeter")],
      ["angle", "Angle", m === "angle"],
      ["quick", "Quick", m === "quick"],
    ]);
    const sign = `<span class="annot-sign-group" data-annot-sign-group ${m === "area" ? "" : "hidden"}>${RULE}${seg("data-annot-sign", "Area total", [
      ["add", "Add", s === "add"],
      ["subtract", "Subtract", s === "subtract"],
    ])}</span>`;
    return `<div class="command-card command-modes">${modes}${sign}</div>`;
  }
  const repeat = chromeState().drawRepeat;
  const kind = annotateModes.kind;
  const length = kind === "length";
  return `<div class="command-card command-modes">${seg("data-annot-chain", "Dimensions", [
    ["single", "Single", length && annotateModes.chain === "single"],
    ["chained", "Chained", length && annotateModes.chain === "chained", "DCO"],
    ["baseline", "Baseline", length && annotateModes.chain === "baseline", "DBA"],
  ])}${RULE}${seg("data-annot-orient", "Direction", [
    ["linear", "Linear", length && annotateModes.orient === "linear"],
    ["aligned", "Aligned", length && annotateModes.orient === "aligned"],
  ])}${RULE}${seg("data-annot-kind", "Measure", [
    ["angle", "Angle", kind === "angle", "DAN"],
    ["radius", "Radius", kind === "radius", "DRA"],
    ["diameter", "Diameter", kind === "diameter", "DDI"],
  ])}${RULE}${seg("data-draw-repeat", "After one Dimension", [
    ["once", "Once", repeat === "once"],
    ["loop", "Loop", repeat === "loop"],
  ])}</div>`;
}

/** The pill's word for the current step, or null when no number is asked for. */
export function annotatePillLabel(tool: AnnotateTool): string | null {
  if (tool !== "dimension" || annotate.chainLine || annotateModes.kind !== "length") {
    return null;
  }
  return annotate.step === "end" ? "Distance" : annotate.step === "place" ? "Offset" : null;
}

function argsHtml(tool: AnnotateTool, scaled: boolean): string {
  const label = annotatePillLabel(tool);
  const pill = `<div class="command-card command-args" data-command-fields data-annot-fields ${label ? "" : "hidden"}><label class="arg-pill"><span class="arg-label" data-annot-label>${esc(label ?? "Distance")}</span><input data-annot-value data-kind="length" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="${esc(label ?? "Distance")}" /><span class="arg-unit">${scaled ? "ft/in" : "in"}</span></label></div>`;
  const note = scaled
    ? ""
    : `<div class="command-card annot-note" data-annot-note role="note">${icon("info", 14)}<span>No Drawing Scale, so this reads paper inches</span><button type="button" class="p-btn" data-annot-calibrate>Calibrate</button></div>`;
  return `${pill}${note}`;
}

/** The whole stack for an annotate tool, in the dock's slot. */
export function renderAnnotateStackHtml(input: { tool: AnnotateTool; scaled: boolean }): string {
  const facts = TOOL_FACTS[input.tool];
  return `
    <div class="command-stack annot-stack" data-command-stack data-annotate-stack="${input.tool}">
      <div class="command-cards">${argsHtml(input.tool, input.scaled)}<span class="grow"></span>${modesHtml(input.tool)}</div>
      <div class="command-bar" data-command-bar role="status" aria-live="polite">
        <span class="command-mark" aria-hidden="true">${icon(facts.icon)}</span>
        <span class="command-prompt" data-command-prompt>${annotatePromptHtml(annotatePrompt(input.tool))}</span>
        <span class="command-readout num" data-command-readout></span>
        <button type="button" class="p-btn" data-annot-keep hidden data-tip="Put this measurement on the Page as a Text box">Keep as text</button>
        <button type="button" class="p-btn is-primary command-done" data-command-done data-tip="Finish" data-tip-key="${keyText("finish")}">Done</button>
      </div>
    </div>`;
}
