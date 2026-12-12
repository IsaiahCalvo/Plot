import { alphaBarHtml, bindAlphaDrag, paintAlphaBar } from "./color-popover-parts.ts";
import { floatBeside } from "./float.ts";
import { REASON_MS, sayAtField } from "./field-guard.ts";
import { cleanFillStyle, FILL_GRAY, FILL_PRESETS, HATCH_COLOR, WALL_SOLID_GRAY, type FillStyle, type FillStyleInput } from "../document/fill-style.ts";
import { hatchPattern } from "../document/hatch.ts";
import { keepWallFill, wallDraft } from "../sheet/wall-focus.ts";
import { paintAnnotationStyles, repaintApp } from "./contracts.ts";
import { withShapeStyle, type ShapeStyleEdit } from "../document/fill-style-actions.ts";
import { isPaintTool, paintForTool, withToolPaint, type PaintTool } from "../document/tool-settings.ts";
import { defaultStroke } from "../document/shapes.ts";
import { byLayerAfterEdit, layerLine, strokeFromLayer } from "../document/layer-style.ts";
import { cleanLetters } from "../document/letter-line.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { closeColorPopover, openColorPopover } from "./color-popover.ts";
import { LAYER_CHOICE, OUTLINE_DASHES } from "./fill-style-panel.ts";
import { layerColor, LAYER_SHAPES } from "../document/layers.ts";
import { editDesk } from "../sheet/edit-command.ts";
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
    const { fill: _old, ...rest } = paint;
    setToolSettings(withToolPaint(settings, tool, { ...rest, stroke: strokeFromLayer(stroke, layerLine(editDesk()?.document.layers, LAYER_SHAPES)), ...(fill && fill.kind !== "none" ? { fill } : {}) }));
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

let closeOpacity: (() => void) | null = null;

function openOpacity(anchor: HTMLButtonElement): void {
  const wasOpen = anchor.getAttribute("aria-expanded") === "true";
  closeOpacity?.();
  closeColorPopover();
  if (wasOpen) return;
  const root = document.createElement("div");
  root.className = "fs-pop opacity-pop";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Opacity");
  const color = "#0062e6";
  let value = Number(anchor.dataset.fsOpacity || 100) / 100;
  let mixed = anchor.dataset.fsOpacity === "";
  const filled = anchor.hasAttribute("data-opacity-fill");
  const style = (next: number) => opacityEdit("both", next, filled);
  const opacity = previewOpacity(anchor, style);
  root.innerHTML = `<div class="opacity-pop-head"><span>Opacity</span><output></output></div>${alphaBarHtml(color, value)}<p class="fs-pop-error" role="alert" hidden></p>`;
  const bar = root.querySelector<HTMLElement>(".cp-alpha")!;
  const readout = root.querySelector("output")!;
  const error = root.querySelector<HTMLElement>(".fs-pop-error")!;
  const show = (next: number | null): void => {
    const shown = next ?? value;
    readout.value = next === null && mixed ? "Mixed" : `${Math.round(shown * 100)}%`;
    paintAlphaBar(bar, color, shown);
    if (next === null && mixed) bar.setAttribute("aria-valuetext", "Mixed opacity");
  };
  show(null);
  document.body.append(root);
  anchor.setAttribute("aria-expanded", "true");
  let stop = floatBeside(root, anchor, { placement: "bottom-start", gap: 6 });
  const cancel = bindAlphaDrag({
    bar,
    current: () => value,
    preview: (next) => { opacity.preview(next); show(next); },
    commit: (next) => {
      const refused = opacity.commit(() => applyStyleEdit(anchor, style(next), true));
      if (typeof refused === "string") {
        error.hidden = false;
        error.textContent = refused;
        return false;
      }
      error.hidden = true;
      value = next;
      mixed = false;
      const fresh = document.querySelector<HTMLButtonElement>("[data-opacity-pill]");
      if (fresh && fresh !== anchor) {
        stop();
        anchor = fresh;
        anchor.setAttribute("aria-expanded", "true");
        stop = floatBeside(root, anchor, { placement: "bottom-start", gap: 6 });
      }
      show(null);
    },
  });
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    close(true);
  };
  const onDown = (event: PointerEvent): void => {
    if (!root.contains(event.target as Node) && !anchor.contains(event.target as Node)) close(false);
  };
  function close(focus: boolean): void {
    cancel();
    stop();
    root.remove();
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onDown, true);
    anchor.setAttribute("aria-expanded", "false");
    if (focus) document.querySelector<HTMLElement>("[data-opacity-pill]")?.focus();
    closeOpacity = null;
  }
  closeOpacity = () => close(false);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onDown, true);
  bar.focus();
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const pill = from?.closest<HTMLButtonElement>("[data-opacity-pill]");
  if (pill) {
    openOpacity(pill);
    return;
  }
  const swatch = from?.closest<HTMLButtonElement>("[data-fs-swatch]:not(:disabled)");
  if (swatch) {
    const which = swatch.dataset.fsSwatch === "line" ? "line" : "fill";
    const pct = swatch.dataset.fsOpacity ?? "100";
    // The same swatch after the panel draws itself anew: its row's kind and target.
    const key = ["data-fs-swatch", "data-fs-ids", "data-fs-tool"].map((name) => (swatch.hasAttribute(name) ? `[${name}="${CSS.escape(swatch.getAttribute(name)!)}"]` : "")).join("");
    const opacity = previewOpacity(swatch, (value) => opacityEdit(which, value));
    openColorPopover({
      anchor: swatch,
      label: which === "line" ? "Outline color" : "Fill color",
      value: swatch.dataset.fsColor || null,
      opacity: pct === "" ? null : Math.min(100, Math.max(0, Number(pct) || 0)) / 100,
      findAnchor: () => document.querySelector<HTMLElement>(key),
      ...(which === "line" ? { byLayer: { on: swatch.hasAttribute("data-fs-by-layer"), color: swatchLayerColor(swatch), pick: () => applyStyleEdit(swatch, { stroke: { byLayer: { color: true } } }, true) } } : {}),
      onPreviewOpacity: opacity.preview,
      onPickOpacity: (value) => opacity.commit(() => applyStyleEdit(swatch, opacityEdit(which, value), true)),
      onPick: (hex, opacity) => {
        // Opacity rides along only when it moved, so a plain color pick reads "Fill: Solid blue".
        const alpha = opacity !== undefined && Math.round(opacity * 100) !== Number(swatch.dataset.fsOpacity ?? 100) ? { opacity } : {};
        return applyStyleEdit(swatch, which === "line" ? { stroke: { color: hex, ...alpha } } : { fill: { color: hex, ...alpha } }, true);
      },
    });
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
  if (field.matches("[data-fs-weight], [data-fs-dash]") && field.value === LAYER_CHOICE) {
    const part = field.matches("[data-fs-weight]") ? "weight" : "dash";
    showRefusal(field, applyStyleEdit(field, { stroke: { byLayer: { [part]: true } } }));
  } else if (field.matches("[data-fs-weight]") && field.value) {
    showRefusal(field, applyStyleEdit(field, { stroke: { weightIn: Number(field.value) } }));
  } else if (field.matches("[data-fs-dash]") && field.value) {
    const dash = OUTLINE_DASHES.find((d) => d.key === field.value)?.dash;
    if (dash) showRefusal(field, applyStyleEdit(field, { stroke: { dash } }));
  } else if (field.matches("[data-fs-letters]")) {
    const letters = cleanLetters(field.value);
    if (letters === (field.dataset.ppWas ?? "")) return;
    showRefusal(field, applyStyleEdit(field, { stroke: { letters } }));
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
  if (event.key === "Enter" && field instanceof HTMLInputElement && field.matches("[data-fs-scale], [data-fs-angle], [data-fs-letters]")) {
    event.preventDefault();
    field.blur();
  }
}

let installed = false;

export function installFillStyleListeners(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("keydown", onKey);
}
