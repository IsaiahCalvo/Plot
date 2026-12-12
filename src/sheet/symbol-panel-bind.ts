import { REASON_MS, sayAtField } from "../shell/field-guard.ts";
import type { PlotAction } from "../document/model.ts";
import type { SymbolPatch } from "../document/symbol-actions.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { openSheetScale } from "./wall-focus.ts";
import { parseSpan } from "./wall-units.ts";

/**
 * The symbol rows write through `panelAction`: one `editSymbol` per change,
 * one undo step each. Enter and Escape already behave through the grid's own
 * `data-pp-edit` handling; this reads the value on `change`.
 */

function sheetId(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

function send(shapeId: string, patch: SymbolPatch, done: string): void {
  const action: PlotAction = { type: "editSymbol", sheetId: sheetId(), shapeId, patch };
  panelAction.peek()?.(action, done);
}

function refuse(field: HTMLInputElement, why: string): void {
  field.value = field.dataset.ppWas ?? "";
  field.classList.add("is-invalid");
  // The reason shows under the field, as a refused key's does; a native title waited a second and showed only on hover.
  sayAtField(field, why);
  window.setTimeout(() => field.classList.remove("is-invalid"), REASON_MS);
}

function number(text: string): number | null {
  const value = Number(text.replace(/°|in$|"$/gi, "").trim());
  return text.trim() !== "" && Number.isFinite(value) ? value : null;
}

function onChange(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLSelectElement && target.dataset.symbolSelect === "layer") {
    send(target.dataset.symbolShape ?? "", { layerId: target.value }, "Moved to another Layer");
    return;
  }
  if (!(target instanceof HTMLInputElement) || !target.dataset.symbolEdit) {
    return;
  }
  const text = target.value.trim();
  if (text === (target.dataset.ppWas ?? "").trim()) {
    return;
  }
  const shapeId = target.dataset.symbolShape ?? "";
  const edit = target.dataset.symbolEdit;
  if (edit === "angle") {
    const deg = number(text);
    if (deg === null) {
      refuse(target, "Type an angle in degrees, such as 90");
      return;
    }
    send(shapeId, { rotationDeg: deg }, "Symbol turned");
    return;
  }
  if (edit === "x" || edit === "y") {
    const value = number(text);
    const other = document.querySelector<HTMLInputElement>(`[data-symbol-edit="${edit === "x" ? "y" : "x"}"]`);
    const otherValue = number(other?.dataset.ppWas ?? "");
    if (value === null || otherValue === null) {
      refuse(target, "Type a position in paper inches");
      return;
    }
    const at = edit === "x" ? { xIn: value, yIn: otherValue } : { xIn: otherValue, yIn: value };
    send(shapeId, { at }, "Symbol moved");
    return;
  }
  const scale = openSheetScale();
  const value = parseSpan(text, scale);
  if (value === null || value <= 0) {
    refuse(target, scale ? "Type a length such as 5 or 2'-6\"" : "Type a size in paper inches");
    return;
  }
  send(shapeId, edit === "w" ? { widthIn: value } : { heightIn: value }, "Symbol resized");
}

function onClick(event: MouseEvent): void {
  const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-symbol-action]") : null;
  if (!button || button.disabled) {
    return;
  }
  const shapeId = button.dataset.symbolShape ?? "";
  const action = button.dataset.symbolAction;
  if (action === "turn-left") {
    send(shapeId, { turnDeg: -90 }, "Turned 90° left");
  } else if (action === "turn-right") {
    send(shapeId, { turnDeg: 90 }, "Turned 90° right");
  } else if (action === "flip-h") {
    send(shapeId, { flip: "h" }, "Flipped");
  } else if (action === "flip-v") {
    send(shapeId, { flip: "v" }, "Flipped");
  }
}

export function installSymbolPanelListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotSymbolPanel) {
    return;
  }
  marks.__plotSymbolPanel = true;
  document.addEventListener("change", onChange);
  document.addEventListener("click", onClick);
}
