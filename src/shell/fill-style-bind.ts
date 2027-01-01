import { toggleTextAlignCard } from "./text-align-card.ts";
import { glideSamples } from "./sample-glide.ts";
import { isWordMark, markWord, WORD_MARKS } from "./text-side.ts";
import { textAlignLabel } from "../vendor/survey-feel/textAlignGrid.js";
import { calloutHeadWord } from "../document/callout-head.ts";
import { penTypeWord } from "../document/pen-type.ts";
import { withWordMarks } from "../document/word-marks.ts";
import { REASON_MS, sayAtField } from "./field-guard.ts";
import { cleanFillStyle, FILL_GRAY, FILL_PRESETS, HATCH_COLOR, WALL_SOLID_GRAY, type FillStyle, type FillStyleInput } from "../document/fill-style.ts";
import { hatchPattern } from "../document/hatch.ts";
import { keepWallFill, wallDraft } from "../sheet/wall-focus.ts";
import { paintAnnotationStyles, repaintApp } from "./contracts.ts";
import { withShapeStyle, type ShapeStyleEdit } from "../document/fill-style-actions.ts";
import { isPaintTool, paintForTool, withToolPaint, type PaintTool } from "../document/tool-settings.ts";
import { defaultStroke } from "../document/shapes.ts";
import { byLayerAfterEdit, layerLine, strokeFromLayer } from "../document/layer-style.ts";
import { END_TOOLS, HEAD_GRID, startingEnds } from "../document/line-ends.ts";
import { bumpInOf, readBump } from "../document/cloud-bump.ts";
import { cleanLetters } from "../document/letter-line.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { openColorPopover } from "./color-popover.ts";
import { dashKeyOf, DASH_PRESETS } from "../document/dash-presets.ts";
import { weightLabel } from "../document/line-weight.ts";
import { toggleLineCard } from "./line-card.ts";
import { bindAlphaDrag, paintAlphaBar } from "./color-popover-parts.ts";
import { readLook, sampleSvg } from "./style-swatch.ts";
import { layerColor, LAYER_SHAPES } from "../document/layers.ts";
import { editDesk, say } from "../sheet/edit-command.ts";
import { openFillTypeMenu } from "./fill-type-menu.ts";
import { panelAction } from "./selection-panel.ts";
import { DEFAULT_REGION_FILL } from "../document/hatch-fill.ts";

/**
 * Wires the Fill and Outline rows (fill-style-panel.ts). A row names its
 * target: `data-fs-ids` (Shapes on this Sheet: one `setShapeStyle` step) or
 * `data-fs-tool` (the next shape that tool draws: the tool settings). Words
 * follow docs/ui/writing-rules.md.
 */

function sheetId(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

/** A color by its preset name ("blue"), else its hex. */
function colorWords(hex: string): string {
  const preset = FILL_PRESETS.find((item) => item.value === hex.toLowerCase());
  return preset ? preset.label.toLowerCase() : hex;
}

const headWord = (value: string): string => (HEAD_GRID.find((head) => head.value === value)?.label ?? value).toLowerCase();

function capital(text: string): string {
  return text.slice(0, 1).toUpperCase() + text.slice(1);
}

/**
 * The toast names the Fill he now has (UI audit 9, Left 4): "Fill: Brick
 * hatch", "Fill: Solid blue", not "Hatch changed". `base` is the Fill the row
 * showed, so a Solid pick names the color it keeps.
 */
export function describeStyleEdit(edit: ShapeStyleEdit, base?: FillStyle): string {
  const opacity = edit.stroke?.opacity ?? edit.fill?.opacity;
  const words = describeColorEdit(edit, base);
  return opacity === undefined ? words : `${words}, ${Math.round(opacity * 100)}% opacity`;
}

function describeColorEdit(edit: ShapeStyleEdit, base?: FillStyle): string {
  const by = edit.stroke?.byLayer;
  if (by) return `Outline ${by.color ? "color" : by.weight ? "weight" : "dash"}: By layer`;
  if (edit.stroke?.color) return `Outline: ${colorWords(edit.stroke.color)}`;
  if (edit.stroke?.letters !== undefined) return edit.stroke.letters ? `Letters: ${edit.stroke.letters}` : "Letters taken off";
  if (edit.border === "cloud") return "Line: Cloud";
  if (edit.ends) return edit.ends.start ? `Start: ${headWord(edit.ends.start)}` : `End: ${headWord(edit.ends.end ?? "none")}`;
  if (edit.text?.weight) return edit.text.weight === "bold" ? "Text bold" : "Text regular";
  if (edit.text?.align && edit.text.valign) return `Text ${textAlignLabel(edit.text.align, edit.text.valign).toLowerCase()}`;
  if (edit.text?.ink) return `Text color: ${colorWords(edit.text.ink)}`;
  const mark = WORD_MARKS.find((item) => edit.text?.[item.mark] !== undefined)?.mark;
  if (mark) return markWord(mark, edit.text![mark]!);
  if (edit.head) return `Arrowhead: ${calloutHeadWord(edit.head)}`;
  if (edit.pen) return `Pen type: ${penTypeWord(edit.pen)}`;
  if (edit.curve !== undefined) return edit.curve ? "Curve on" : "Curve off";
  if (edit.stroke?.weightIn !== undefined) return `Line: ${weightLabel(edit.stroke.weightIn)}`;
  if (edit.stroke?.dash) return `Line: ${DASH_PRESETS.find((preset) => preset.key === dashKeyOf(edit.stroke!.dash!))?.label ?? "Dashed"}`;
  if (edit.stroke?.bumpIn !== undefined) return "Cloud bump size changed";
  if (edit.stroke) return "Outline changed";
  const fill = edit.fill;
  if (!fill) return "Style changed";
  if (fill.kind === "none") return "Fill: None";
  if (fill.scale !== undefined) return "Hatch scale changed";
  if (fill.angleDeg !== undefined) return "Hatch angle changed";
  let now: FillStyle | null = null;
  try {
    now = cleanFillStyle(fill, base);
  } catch {
    now = null;
  }
  if (!now || now.kind === "none") return fill.kind === "solid" ? "Fill: Solid" : "Fill changed";
  if (now.kind === "solid") return `Fill: Solid ${colorWords(now.color)}`;
  const label = hatchPattern(now.pattern)?.label ?? now.pattern;
  return fill.color !== undefined ? `Fill: ${capital(colorWords(now.color))} ${label.toLowerCase()} hatch` : `Fill: ${label} hatch`;
}

/** The Fill the row shows now, read off its type button and swatch. */
function rowFill(from: HTMLElement): FillStyle | undefined {
  // The swatch and the type button share one line (fill-style-panel.ts).
  const box = from.closest(".fs-line");
  const now = box?.querySelector<HTMLElement>("[data-fs-type]")?.dataset.fsNow ?? "";
  const color = box?.querySelector<HTMLElement>('[data-fs-swatch="fill"]')?.dataset.fsColor ?? "";
  if (!now || now === "none") return { kind: "none" };
  if (!color) return undefined;
  if (now === "solid") return { kind: "solid", color };
  return { kind: "hatch", pattern: now, color, scale: 1, angleDeg: 0 };
}

/** Sends the edit to the target. A string back means Plot refused it, and says why. */
export function applyStyleEdit(from: HTMLElement, edit: ShapeStyleEdit, inline = false): string | void {
  return glideSamples(() => sendStyleEdit(from, edit, inline));
}

function sendStyleEdit(from: HTMLElement, edit: ShapeStyleEdit, inline: boolean): string | void {
  const tool = from.dataset.fsTool;
  if (tool === "wall") return editNextWall(edit);
  if (tool && isPaintTool(tool)) return editTool(tool, edit);
  const ids = (from.dataset.fsIds ?? "").split(",").filter(Boolean);
  if (ids.length === 0) return;
  const send = panelAction.peek();
  if (!send) return "This job is open read-only.";
  const refused = send({ type: "setShapeStyle", sheetId: sheetId(), shapeIds: ids, style: edit }, describeStyleEdit(edit, rowFill(from)), inline);
  return typeof refused === "string" ? refused : undefined;
}

/** The Wall tool's Next wall Fill: kept on this computer for the next job too (wall-focus.ts). */
function editNextWall(edit: ShapeStyleEdit): string | void {
  if (!edit.fill) return;
  try {
    const now = wallDraft.fill ?? { kind: "solid" as const, color: WALL_SOLID_GRAY };
    wallDraft.fill = cleanFillStyle(edit.fill, now, { scale: 0.35, solid: WALL_SOLID_GRAY, hatch: "#131313" });
    keepWallFill(wallDraft.fill);
    repaintApp.peek()?.();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function editTool(tool: PaintTool, edit: ShapeStyleEdit): string | void {
  const settings = toolSettings();
  const paint = paintForTool(settings, tool);
  try {
    // The Hatch tool always lays a Fill: its first one is ANSI31 (hatch-fill.ts).
    const base = paint.fill ?? (tool === "hatch" ? DEFAULT_REGION_FILL : { kind: "none" as const });
    const fill = edit.fill ? cleanFillStyle(edit.fill, base, { scale: 0.5, solid: FILL_GRAY, hatch: HATCH_COLOR }) : paint.fill;
    const stroke = edit.stroke ? defaultStroke({ ...paint.stroke, ...edit.stroke, ...(edit.stroke.dash ? { dash: [...edit.stroke.dash] } : {}), byLayer: byLayerAfterEdit(paint.stroke.byLayer, edit.stroke, edit.stroke.byLayer) }) : paint.stroke;
    const { fill: _old, border: was, bold: wasBold, align: wasAlign, valign: wasValign, italic, underline, strike, ink, head: wasHead, pen: wasPen, curve: wasCurve, ...rest } = paint;
    const marks = withWordMarks({ italic, underline, strike, ink }, edit.text ?? {});
    const head = edit.head ?? wasHead;
    const pen = edit.pen ?? wasPen;
    const ends = edit.ends ? { ...(paint.ends ?? startingEnds(tool) ?? END_TOOLS.line), ...edit.ends } : paint.ends;
    const bold = edit.text?.weight ? edit.text.weight === "bold" : wasBold === true;
    const align = edit.text?.align ?? wasAlign;
    const valign = edit.text?.valign ?? wasValign;
    // The Cloud tool's plain line is the cloud itself.
    const plain = tool === "cloud" && edit.border === "cloud";
    const cloud = edit.border === undefined ? was === "cloud" : edit.border === "cloud";
    setToolSettings(withToolPaint(settings, tool, { ...rest, stroke: strokeFromLayer(plain ? { ...stroke, dash: [] } : stroke, layerLine(editDesk()?.document.layers, LAYER_SHAPES)), ...(fill && fill.kind !== "none" ? { fill } : {}), ...(cloud ? { border: "cloud" as const } : {}), ...(ends ? { ends } : {}), ...(bold ? { bold: true as const } : {}), ...(align === "center" || align === "right" ? { align } : {}), ...(valign ? { valign } : {}), ...marks, ...(head && head !== "solid" ? { head } : {}), ...(pen && pen !== "basic" ? { pen } : {}), ...(edit.curve ?? wasCurve ? { curve: true as const } : {}) }));
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** The color a By layer outline would take: the picked Shape's Layer, or Annotations for a tool's next shape. */
function swatchLayerColor(swatch: HTMLElement): string {
  const desk = editDesk();
  const first = (swatch.dataset.fsIds ?? "").split(",")[0];
  const layerId = desk?.sheet.shapes.find((shape) => shape.id === first)?.layerId ?? LAYER_SHAPES;
  return layerColor(layerId, desk?.document.layers);
}

function showRefusal(field: HTMLElement, why: string | void): void {
  if (typeof why !== "string") return;
  // A refused scale or angle goes back to the old value, with the reason under the row (field rules).
  const old = field instanceof HTMLInputElement && field.type === "text" ? field.dataset.ppWas : undefined;
  if (field instanceof HTMLInputElement && old !== undefined) field.value = old;
  field.setAttribute("aria-invalid", "true");
  const row = field.closest(".pp-row");
  row?.parentElement?.querySelector(".fs-error")?.remove();
  row?.insertAdjacentHTML("afterend", `<p class="pp-error fs-error is-heard" role="alert"></p>`);
  const note = row?.nextElementSibling;
  if (note) note.textContent = old ? `${why.replace(/\.$/, "")}, so it is still “${old}”.` : why;
  // Heard from the note, seen in the tip under the field: no row moves.
  sayAtField(field, why);
  const clear = (): void => {
    window.clearTimeout(timer);
    field.removeEventListener("input", clear);
    field.removeAttribute("aria-invalid");
    note?.remove();
  };
  field.addEventListener("input", clear, { once: true });
  const timer = window.setTimeout(clear, REASON_MS);
}

function opacityEdit(which: "line" | "fill" | "both", value: number, filled = false): ShapeStyleEdit {
  return {
    ...(which !== "fill" ? { stroke: { opacity: value } } : {}),
    ...(which === "fill" || which === "both" && filled ? { fill: { opacity: value } } : {}),
  };
}

function previewOpacity(from: HTMLElement, style: (value: number) => ShapeStyleEdit) {
  const sheetId = editDesk()?.sheet.id;
  const ids = (from.dataset.fsIds ?? "").split(",").filter(Boolean);
  const draft = "[data-draw-overlay]";
  let previewed = false;
  let frame = 0;
  let pending: number | null = null;
  const paint = (value: number | null): void => {
    const desk = editDesk();
    if (!desk || desk.sheet.id !== sheetId || !desk.desk.isConnected) return;
    if (!ids.length) {
      const overlay = desk.desk.querySelector<SVGElement>(draft);
      if (value === null) overlay?.style.removeProperty("opacity");
      else overlay?.style.setProperty("opacity", String(value));
      return;
    }
    if (value === null && !previewed) return;
    try {
      const sheet = value === null ? desk.sheet : withShapeStyle(desk.sheet, ids, style(value));
      paintAnnotationStyles.peek()?.(sheet, desk.document.selection, desk.desk);
      previewed = value !== null;
    } catch {
      // The committed edit reports the same validation error through the popover.
    }
  };
  const stopFrame = (): void => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
  const preview = (value: number | null): void => {
    if (value === null) {
      stopFrame();
      paint(null);
      return;
    }
    pending = value;
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      paint(pending);
    });
  };
  const commit = (apply: () => string | void): string | void => {
    stopFrame();
    const overlay = !ids.length ? editDesk()?.desk.querySelector<SVGElement>(draft) : null;
    const refused = apply();
    if (typeof refused !== "string") overlay?.style.removeProperty("opacity");
    return refused;
  };
  return { preview, commit };
}

/** Finds a pop-up's own button again after the panel draws itself anew. */
function keyOf(swatch: HTMLElement): string {
  return ["data-fs-swatch", "data-fs-ids", "data-fs-tool", "data-fs-side", "data-sel-style"].map((name) => (swatch.hasAttribute(name) ? `[${name}="${CSS.escape(swatch.getAttribute(name)!)}"]` : "")).join("");
}

/** The color pop-up on one side of the swatch's annotation; its tabs open the other side in its place. */
export function openColorSide(swatch: HTMLElement, which: "line" | "fill"): void {
  const look = readLook(swatch);
  const both = look?.fill !== undefined;
  const side = !look ? null : which === "fill" ? look.fill ?? null : look.line;
  const none = side?.color === "none";
  const color = side ? (none ? null : side.color) : swatch.dataset.fsColor || null;
  const shownPct = side ? (side.opacity === null ? null : Math.round(side.opacity * 100)) : swatch.dataset.fsOpacity === "" ? null : Math.min(100, Math.max(0, Number(swatch.dataset.fsOpacity ?? "100") || 0));
  const key = keyOf(swatch);
  const find = (): HTMLElement | null => document.querySelector<HTMLElement>(key);
  const opacity = previewOpacity(swatch, (value) => opacityEdit(which, value));
  const byLayer = look ? look.line.byLayer : swatch.hasAttribute("data-fs-by-layer");
  const fillColor = look?.fill?.color && look.fill.color !== "none" ? look.fill.color : null;
  const sample = look && {
    svg: sampleSvg(look),
    style: `--cp-line:${look.line.color ?? "#888888"};--cp-line-a:${look.line.opacity ?? 1};--cp-fill:${fillColor ?? "#ffffff"};--cp-fill-a:${fillColor ? look.fill!.opacity ?? 1 : 0}`,
  };
  openColorPopover({
    anchor: swatch,
    label: which === "line" ? "Outline color" : "Fill color",
    value: color,
    opacity: shownPct === null ? null : shownPct / 100,
    findAnchor: find,
    ...(sample ? { sample } : {}),
    ...(both ? { tabs: { on: which === "fill" ? "fill" as const : "border" as const, pick: (next: "fill" | "border") => openColorSide(find() ?? swatch, next === "fill" ? "fill" : "line") } } : {}),
    ...(look && which === "fill" ? { none: { on: none, pick: () => applyStyleEdit(swatch, { fill: { kind: "none" } }, true) } } : {}),
    ...(which === "line" && fillColor ? { match: fillColor } : {}),
    ...(look && which === "fill" && swatch.dataset.fsSwatch === "line" ? { paintAnchor: (at: HTMLElement, hex: string) => at.style.setProperty("--ring-fill", hex) } : {}),
    ...(which === "line" ? { byLayer: { on: byLayer, color: swatchLayerColor(swatch), pick: () => applyStyleEdit(swatch, { stroke: { byLayer: { color: true } } }, true) } } : both ? { byLayerOff: true } : {}),
    onPreviewOpacity: opacity.preview,
    onPickOpacity: (value) => opacity.commit(() => applyStyleEdit(swatch, opacityEdit(which, value), true)),
    onPick: (hex, value) => {
      // Opacity rides along only when it moved, so a plain color pick reads "Fill: Solid blue".
      const alpha = value !== undefined && Math.round(value * 100) !== (shownPct ?? 100) ? { opacity: value } : {};
      return applyStyleEdit(swatch, which === "line" ? { stroke: { color: hex, ...alpha } } : { fill: { color: hex, ...alpha } }, true);
    },
  });
}

/** The words' own color: no opacity of its own, as it goes with the box's. */
function openWordsColor(swatch: HTMLElement): void {
  const key = keyOf(swatch);
  openColorPopover({
    anchor: swatch,
    label: "Text color",
    value: swatch.dataset.fsColor || null,
    findAnchor: () => document.querySelector<HTMLElement>(key),
    onPick: (hex) => applyStyleEdit(swatch, { text: { ink: hex } }, true),
  });
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const line = from?.closest<HTMLButtonElement>("[data-line-open]:not(:disabled)");
  if (line) {
    toggleLineCard(line, {
      apply: (at, edit) => applyStyleEdit(at, edit, true),
      opacity: (at) => previewOpacity(at, (value) => opacityEdit("both", value, at.hasAttribute("data-line-filled"))),
    });
    return;
  }
  // The one beside the words he types is the typing bar's (text-edit-bar.ts): the keys go back to the words.
  const align = from?.closest<HTMLButtonElement>('[data-text-align]:not([data-text-align="typing"], :disabled)');
  if (align) return toggleTextAlignCard(align, { pick: (at, edit) => applyStyleEdit(at, edit, true), refuse: (why) => say(why, "error") });
  const words = from?.closest<HTMLButtonElement>("[data-fs-weight], [data-fs-mark], [data-fs-ink], [data-fs-curve]");
  if (words) {
    const { fsWeight, fsMark, fsInk, fsCurve } = words.dataset;
    const off = words.getAttribute("aria-pressed") !== "true";
    if (fsCurve !== undefined) return void applyStyleEdit(words, { curve: words.getAttribute("aria-checked") !== "true" }, true);
    if (isWordMark(fsMark)) return void applyStyleEdit(words, { text: { [fsMark]: off } }, true);
    if (fsInk) return void applyStyleEdit(words, { text: { ink: fsInk } }, true);
    applyStyleEdit(words, { text: { weight: fsWeight === "bold" ? "bold" : "regular" } }, true);
    return;
  }
  const swatch = from?.closest<HTMLButtonElement>("[data-fs-swatch]:not(:disabled)");
  if (swatch?.dataset.fsSwatch === "words") return openWordsColor(swatch);
  if (swatch) {
    // A ring with both sides opens on Fill, as Survey's does.
    const side = swatch.dataset.fsSide ?? (swatch.hasAttribute("data-fs-look") && readLook(swatch)?.fill ? "fill" : swatch.dataset.fsSwatch);
    openColorSide(swatch, side === "line" ? "line" : "fill");
    return;
  }
  const type = from?.closest<HTMLButtonElement>("[data-fs-type]:not(:disabled)");
  if (type) {
    openFillTypeMenu(type, type.dataset.fsNow ?? "", (value) => {
      const fill: FillStyleInput = value === "none" || value === "solid" ? { kind: value } : { kind: "hatch", pattern: value };
      showRefusal(type, applyStyleEdit(type, { fill }));
    });
  }
}

function onChange(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) return;
  if (field.matches("[data-fs-letters]")) {
    const letters = cleanLetters(field.value);
    if (letters === (field.dataset.ppWas ?? "")) return;
    showRefusal(field, applyStyleEdit(field, { stroke: { letters } }));
  } else if (field.matches("[data-fs-bump]")) {
    const level = readBump(field.value);
    // Survey's field: words or nothing in it change nothing.
    field.value = level === null ? (field.dataset.ppWas ?? "") : String(level);
    if (level === null || field.value === field.dataset.ppWas) return;
    showRefusal(field, applyStyleEdit(field, { stroke: { bumpIn: bumpInOf(level) } }));
  } else if (field.matches("[data-fs-scale], [data-fs-angle]")) {
    const text = field.value.trim().replace(/[×x°]$/i, "").trim();
    if (text === "" || text === field.dataset.ppWas) return;
    const value = Number(text);
    const edit: FillStyleInput = field.matches("[data-fs-scale]") ? { scale: Number.isFinite(value) ? value : Number.NaN } : { angleDeg: Number.isFinite(value) ? value : Number.NaN };
    showRefusal(field, applyStyleEdit(field, { fill: edit }, true));
  }
}

function onKey(event: KeyboardEvent): void {
  const field = event.target;
  if (event.key === "Enter" && field instanceof HTMLInputElement && field.matches("[data-fs-scale], [data-fs-angle], [data-fs-letters], [data-fs-bump]")) {
    event.preventDefault();
    field.blur();
  }
}

const opacityBars = new WeakSet<HTMLElement>();

/** The panel's Opacity bar is drawn with the panel, so it is bound the first time it is pressed or focused. */
function bindPanelOpacity(event: Event): void {
  const bar = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-pp-opacity] .cp-alpha") : null;
  const holder = bar?.closest<HTMLElement>("[data-pp-opacity]");
  if (!bar || !holder || opacityBars.has(bar)) return;
  opacityBars.add(bar);
  const current = (): number => (holder.dataset.ppOpacity ? Number(holder.dataset.ppOpacity) : 1);
  const style = (value: number): ShapeStyleEdit => opacityEdit("both", value, holder.hasAttribute("data-line-filled"));
  // A paint keeps this node for the next pick, so what it writes to is read at each press.
  let live: ReturnType<typeof previewOpacity> | null = null;
  bindAlphaDrag({
    bar,
    current,
    preview: (value) => {
      if (value !== null) live ??= previewOpacity(holder, style);
      live?.preview(value);
      if (value === null) live = null;
      paintAlphaBar(bar, holder.dataset.lineColor ?? "#888888", value ?? current());
      holder.querySelector("output")!.value = value === null && !holder.dataset.ppOpacity ? "Mixed" : `${Math.round((value ?? current()) * 100)}%`;
    },
    commit: (value) => {
      const refused = (live ?? previewOpacity(holder, style)).commit(() => applyStyleEdit(holder, style(value), true));
      live = null;
      showRefusal(holder, refused);
      return typeof refused !== "string";
    },
  });
}

let installed = false;

export function installFillStyleListeners(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", bindPanelOpacity, true);
  document.addEventListener("focusin", bindPanelOpacity);
}
