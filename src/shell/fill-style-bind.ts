import { cleanFillStyle, FILL_GRAY, HATCH_COLOR, WALL_SOLID_GRAY, type FillStyleInput } from "../document/fill-style.ts";
import { wallDraft } from "../sheet/wall-focus.ts";
import { repaintApp } from "./contracts.ts";
import type { ShapeStyleEdit } from "../document/fill-style-actions.ts";
import { isPaintTool, paintForTool, withToolPaint, type PaintTool } from "../document/tool-settings.ts";
import { defaultStroke } from "../document/shapes.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { openColorPopover } from "./color-popover.ts";
import { OUTLINE_DASHES } from "./fill-style-panel.ts";
import { openFillTypeMenu } from "./fill-type-menu.ts";
import { panelAction } from "./selection-panel.ts";

/**
 * Wires the Fill and Outline rows (fill-style-panel.ts). A row names its
 * target: `data-fs-ids` (Shapes on this Sheet: one `setShapeStyle` step) or
 * `data-fs-tool` (the next shape that tool draws: the tool settings). Words
 * follow docs/ui/writing-rules.md.
 */

function sheetId(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

function describe(edit: ShapeStyleEdit): string {
  if (edit.stroke?.color) return "Outline color changed";
  if (edit.stroke) return "Outline changed";
  const fill = edit.fill;
  if (fill?.kind === "none") return "Fill removed";
  if (fill?.color) return "Fill color changed";
  if (fill?.scale !== undefined) return "Hatch scale changed";
  if (fill?.angleDeg !== undefined) return "Hatch angle changed";
  return fill?.kind === "solid" ? "Fill set to solid" : "Hatch changed";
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
  const refused = send({ type: "setShapeStyle", sheetId: sheetId(), shapeIds: ids, style: edit }, describe(edit), inline);
  return typeof refused === "string" ? refused : undefined;
}

/** The Wall tool's Next wall Fill: kept for this session, as its Thickness is. */
function editNextWall(edit: ShapeStyleEdit): string | void {
  if (!edit.fill) return;
  try {
    const now = wallDraft.fill ?? { kind: "solid" as const, color: WALL_SOLID_GRAY };
    wallDraft.fill = cleanFillStyle(edit.fill, now, { scale: 0.35, solid: WALL_SOLID_GRAY, hatch: "#131313" });
    repaintApp.peek()?.();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function editTool(tool: PaintTool, edit: ShapeStyleEdit): string | void {
  const settings = toolSettings();
  const paint = paintForTool(settings, tool);
  try {
    const fill = edit.fill ? cleanFillStyle(edit.fill, paint.fill ?? { kind: "none" }, { scale: 0.5, solid: FILL_GRAY, hatch: HATCH_COLOR }) : paint.fill;
    const stroke = edit.stroke ? defaultStroke({ ...paint.stroke, ...edit.stroke, ...(edit.stroke.dash ? { dash: [...edit.stroke.dash] } : {}) }) : paint.stroke;
    const { fill: _old, ...rest } = paint;
    setToolSettings(withToolPaint(settings, tool, { ...rest, stroke, ...(fill && fill.kind !== "none" ? { fill } : {}) }));
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function showRefusal(field: HTMLElement, why: string | void): void {
  if (typeof why !== "string") return;
  field.setAttribute("aria-invalid", "true");
  field.title = why;
  const row = field.closest(".pp-row");
  row?.parentElement?.querySelector(".fs-error")?.remove();
  row?.insertAdjacentHTML("afterend", `<p class="pp-error fs-error" role="alert"></p>`);
  const note = row?.nextElementSibling;
  if (note) note.textContent = why;
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const swatch = from?.closest<HTMLButtonElement>("[data-fs-swatch]:not(:disabled)");
  if (swatch) {
    const which = swatch.dataset.fsSwatch === "line" ? "line" : "fill";
    openColorPopover({
      anchor: swatch,
      label: which === "line" ? "Outline color" : "Fill color",
      value: swatch.dataset.fsColor || null,
      onPick: (hex) => applyStyleEdit(swatch, which === "line" ? { stroke: { color: hex } } : { fill: { color: hex } }, true),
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
  if (field.matches("[data-fs-weight]") && field.value) {
    showRefusal(field, applyStyleEdit(field, { stroke: { weightIn: Number(field.value) } }));
  } else if (field.matches("[data-fs-dash]") && field.value) {
    const dash = OUTLINE_DASHES.find((d) => d.key === field.value)?.dash;
    if (dash) showRefusal(field, applyStyleEdit(field, { stroke: { dash } }));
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
  if (event.key === "Enter" && field instanceof HTMLInputElement && field.matches("[data-fs-scale], [data-fs-angle]")) {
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
