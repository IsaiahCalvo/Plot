import { styleRowHtml } from "./style-row.ts";
import { commandPrompt, currentDrawSession, isDrawTool, type DeskTool } from "../sheet/draw-ui.ts";
import { fromBase, trackingActive } from "../sheet/snap-override.ts";
import { chromeState } from "./chrome-state.ts";
import { installFillStyleListeners } from "./fill-style-bind.ts";
import { eraseSizePillHtml } from "./line-card.ts";
import type { ArcConstruction, CircleConstruction } from "../document/shapes.ts";
import { icon, type IconName } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";
import { TOOL_FACTS } from "./tool-labels.ts";
import { editArgsCardHtml, editModesCardHtml } from "../sheet/edit-bar.ts";
import { isEditTool } from "../sheet/edit-spec.ts";
import { renderAnnotateStackHtml } from "./annotate-bar.ts";
import { isAnnotateTool } from "../sheet/annotate-state.ts";
import { installWallCommandListeners, wallArgsCardHtml, wallModesHtml } from "../sheet/wall-command.ts";
import { installPathwayCommandListeners, pathwayArgsCardHtml, pathwayModesHtml } from "../sheet/pathway-command.ts";
import { installSplineCommandListeners, splineModesHtml } from "../sheet/spline-command.ts";
import { installPolylineCommandListeners, polylineModesHtml } from "../sheet/polyline-command.ts";
import { installShapeCommandListeners, shapeArgsCardHtml, shapeDistanceLabel, shapeModesHtml } from "../sheet/shape-command.ts";
import { keyText } from "./keymap.ts";
import { along } from "../document/snap-tracking.ts";
import { lastTrack } from "../sheet/tracking-ui.ts";

installWallCommandListeners();
installPathwayCommandListeners();
installSplineCommandListeners();
installPolylineCommandListeners();
installShapeCommandListeners();

/**
 * Rayon's command flow, measured: while a command waits, a 578 x 38 row stands
 * above the dock, where Survey puts a tool's settings (tool icon on a blue tint, a one-line prompt with the nouns
 * in bold, and a blue Done). Argument pills sit in their own card above it;
 * mode toggles sit beside it, or under it when they are wide.
 *
 * `desk.ts` binds `[data-command-done]`, `[data-command-distance]`,
 * `[data-command-angle]`, `[data-command-number]` and the construction toggles
 * by selector, so those names do not change.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The words Rayon sets in bold: what he is asked to give. */
const NOUNS = new Set([
  "point", "distance", "corner", "center", "radius", "line", "shape", "angle", "factor",
  "start", "end", "base", "spacing", "piece", "side", "width", "height", "erase", "trim",
  "objects", "count", "length", "mirror", "polyline",
]);

/** The prompt as HTML, with each noun in `<b>`. */
export function promptHtml(text: string): string {
  return text
    .split(" ")
    .map((word) => {
      const bare = word.toLowerCase().replace(/[^a-z]/g, "");
      if (!NOUNS.has(bare)) return escapeHtml(word);
      // The noun goes bold, not the comma or full stop after it.
      const [, core = word, tail = ""] = /^(.*?)([,.;:]*)$/.exec(word) ?? [];
      return `<b>${escapeHtml(core)}</b>${escapeHtml(tail)}`;
    })
    .join(" ");
}

const SPAN_TOOLS: readonly DeskTool[] = ["line", "wall", "arrow", "polyline"];
const NUMBER_TOOLS: readonly DeskTool[] = ["fillet", "chamfer", "rotate", "scale", "array"];

export function numberLabel(tool: DeskTool): string {
  return tool === "fillet" ? "Radius" : tool === "rotate" ? "Angle" : tool === "scale" ? "Factor" : tool === "array" ? "Count" : "Distance";
}

function numberUnit(tool: DeskTool): string {
  return tool === "rotate" ? "°" : tool === "scale" ? "×" : tool === "array" ? "" : "in";
}

function pill(label: string, field: string, unit: string, placeholder = ""): string {
  return `<label class="arg-pill"><span class="arg-label" ${field === "data-command-number" ? "data-command-number-label" : ""}>${escapeHtml(label)}</span><input ${field} data-kind="${field === "data-command-distance" ? "point" : unit === "°" ? "degrees" : unit === "×" ? "number" : unit === "" ? "whole" : "length"}" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="${escapeHtml(placeholder)}" /><span class="arg-unit">${escapeHtml(unit)}</span></label>`;
}

function argsCardHtml(tool: DeskTool, pending: number, scaled: boolean): string {
  if (isEditTool(tool)) {
    return editArgsCardHtml(scaled);
  }
  const wallArgs = wallArgsCardHtml(tool, pending, scaled);
  if (wallArgs !== null) {
    return wallArgs;
  }
  const pathwayArgs = pathwayArgsCardHtml(tool);
  if (pathwayArgs !== null) {
    return pathwayArgs;
  }
  const shapeArgs = shapeArgsCardHtml(tool, pending, scaled);
  if (shapeArgs !== null) {
    return shapeArgs;
  }
  if (SPAN_TOOLS.includes(tool)) {
    // Scaled: a bare number is feet and 12'6" reads like a tape. Unscaled: paper inches.
    return `<div class="command-card command-args" data-command-fields ${pending > 0 ? "" : "hidden"}>${pill("Distance", "data-command-distance", scaled ? "ft/in" : "in")}${pill("Angle", "data-command-angle", "°")}</div>`;
  }
  if (NUMBER_TOOLS.includes(tool)) {
    const holder = tool === "rotate" ? "90" : tool === "scale" ? "2" : tool === "array" ? "3" : "0.25";
    return `<div class="command-card command-args" data-command-fields hidden>${pill(numberLabel(tool), "data-command-number", numberUnit(tool), holder)}</div>`;
  }
  return "";
}

function toggle(attr: string, value: string, label: string, on: boolean, key = ""): string {
  const tipKey = key ? ` data-tip-key="${escapeHtml(key)}"` : "";
  return `<button type="button" class="seg-item" ${attr}="${value}" aria-pressed="${on}" data-tip="${escapeHtml(label)}"${tipKey} aria-label="${escapeHtml(label)}">${escapeHtml(label)}</button>`;
}

function constructionSegHtml(tool: DeskTool, circle: CircleConstruction, arc: ArcConstruction): string {
  if (tool === "circle") {
    const items: readonly [CircleConstruction, string][] = [["box", "Box"], ["radius", "Radius"], ["diameter", "Diameter"], ["2point", "2-point"], ["3point", "3-point"]];
    return `<div class="seg" role="group" aria-label="Ellipse by">${items.map(([value, label]) => toggle("data-circle-construction", value, label, circle === value)).join("")}</div>`;
  }
  if (tool === "arc") {
    const items: readonly [ArcConstruction, string][] = [["3point", "3-point"], ["cse", "Center"]];
    return `<div class="seg" role="group" aria-label="Arc by">${items.map(([value, label]) => toggle("data-arc-construction", value, label, arc === value)).join("")}</div>`;
  }
  return "";
}

/** Rayon's Once / Loop on every Shape command. */
function repeatSegHtml(): string {
  const repeat = chromeState().drawRepeat;
  return `<div class="seg" role="group" aria-label="After one Annotation">${toggle("data-draw-repeat", "once", "Once", repeat === "once")}${toggle("data-draw-repeat", "loop", "Loop", repeat === "loop")}</div>`;
}

/** Survey's two erasers and the eraser's width. */
function eraserCardHtml(): string {
  installFillStyleListeners();
  const { eraseWhole, erasePt } = chromeState();
  const kind = (value: string, label: string, name: IconName, on: boolean): string =>
    `<button type="button" class="seg-item seg-icon" data-erase-kind="${value}" aria-pressed="${on}" ${tipAttrs(label, null)}>${icon(name, 18)}</button>`;
  return `<div class="command-card command-modes"><div class="seg" role="group" aria-label="Eraser type">${kind("full", "Full Eraser", "eraserFull", eraseWhole)}${kind("partial", "Partial Eraser", "eraserPartial", !eraseWhole)}</div><span class="seg-rule" aria-hidden="true"></span>${eraseSizePillHtml(erasePt)}</div>`;
}

function modesCardHtml(tool: DeskTool, circle: CircleConstruction, arc: ArcConstruction): string {
  if (isEditTool(tool)) {
    return editModesCardHtml();
  }
  if (tool === "erase") {
    return eraserCardHtml();
  }
  const construction = constructionSegHtml(tool, circle, arc) || wallModesHtml(tool) || pathwayModesHtml(tool) || splineModesHtml(tool) || polylineModesHtml(tool) || shapeModesHtml(tool);
  const repeat = isDrawTool(tool) || tool === "opening" || tool === "zone" ? repeatSegHtml() : "";
  if (!construction && !repeat) {
    return "";
  }
  const rule = construction && repeat ? `<span class="seg-rule" aria-hidden="true"></span>` : "";
  return `<div class="command-card command-modes">${construction}${rule}${repeat}</div>`;
}

/** The three cards that stand in the dock slot while a command runs. Empty for Select. */
export function renderCommandStackHtml(input: { tool: DeskTool; circle?: CircleConstruction; arc?: ArcConstruction; scaled?: boolean }): string {
  if (isAnnotateTool(input.tool)) {
    return renderAnnotateStackHtml({ tool: input.tool, scaled: input.scaled ?? false });
  }
  const pending = currentDrawSession()?.points.length ?? 0;
  const prompt = commandPrompt(input.tool, pending, input.circle);
  if (!prompt) {
    return "";
  }
  const facts = TOOL_FACTS[input.tool];
  const args = argsCardHtml(input.tool, pending, input.scaled ?? false);
  const look = styleRowHtml(input.tool);
  const modes = modesCardHtml(input.tool, input.circle ?? "radius", input.arc ?? "3point");
  return `
    <div class="command-stack" data-command-stack>
      ${args || modes || look ? `<div class="command-cards">${args}<span class="grow"></span>${look}${modes}</div>` : ""}
      <div class="command-bar" data-command-bar role="status" aria-live="polite">
        <span class="command-mark" aria-hidden="true">${icon(facts.icon)}</span>
        <span class="command-prompt" data-command-prompt>${promptHtml(prompt)}</span>
        <span class="command-readout num" data-command-readout></span>
        <button type="button" class="p-btn is-primary command-done" data-command-done data-tip="Finish" data-tip-key="${keyText("finish")}">Done</button>
      </div>
    </div>`;
}

/** Called by the desk between paints, as the pending point count changes. */
export function paintCommandPrompt(root: ParentNode, tool: DeskTool, pending: number): void {
  const prompt = root.querySelector<HTMLElement>("[data-command-prompt]");
  if (!prompt) {
    return;
  }
  prompt.innerHTML = promptHtml(commandPrompt(tool, pending));
  const fields = root.querySelector<HTMLElement>("[data-command-fields]");
  if (fields) {
    const number = root.querySelector("[data-command-number]");
    // On a tracking guide a length can be typed before the first point (direct distance entry).
    // After FROM's base point, the offset is typed here even before the first point.
    fields.hidden = number ? pending < 2 : pending < 1 && along(lastTrack()) === null && fromBase() === null && !trackingActive();
  }
  const label = root.querySelector("[data-command-number-label]");
  if (label) {
    label.textContent = numberLabel(tool);
  }
  const spanLabel = root.querySelector("[data-command-distance-label]");
  const spanWord = shapeDistanceLabel(tool, pending);
  if (spanLabel && spanWord) {
    spanLabel.textContent = spanWord;
    // A height runs square to the side: an angle has nothing to set.
    const angle = root.querySelector("[data-command-angle]")?.closest<HTMLElement>(".arg-pill");
    if (angle) angle.hidden = spanWord === "Height";
  }
}
