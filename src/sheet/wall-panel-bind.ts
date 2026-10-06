import type { PlotAction } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import type { WallEdit } from "../document/wall-actions.ts";
import { isOpeningKind, type Opening } from "../document/walls.ts";
import { repaintApp } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { openSheetNow, openSheetScale, setFocusedOpening, wallDraft } from "./wall-focus.ts";
import { parseSpan, parseThickness } from "./wall-units.ts";

/**
 * The right panel's Wall, Opening and Zone fields write through `panelAction`,
 * one edit and one undo step each, like every other row in the grid. Enter and
 * Escape already behave (the grid's own `data-pp-edit` handling); this reads
 * the value on `change`.
 */

function sheetId(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

function send(edit: WallEdit, done: string): void {
  const action: PlotAction = { type: "editWalls", sheetId: sheetId(), edit };
  panelAction.peek()?.(action, done);
}

function refuse(field: HTMLInputElement, why: string): void {
  field.value = field.dataset.ppWas ?? "";
  field.classList.add("is-invalid");
  field.title = why;
  window.setTimeout(() => field.classList.remove("is-invalid"), 2400);
}

/** The opening's width from its row's host, so "From start" can center it. */
function widthOf(field: HTMLElement): number {
  const scope = field.closest("[data-selection-section]") ?? document;
  const width = scope.querySelector<HTMLInputElement>(`[data-wall-edit="width"]`);
  return parseSpan(width?.dataset.ppWas ?? "", openSheetScale()) ?? 0;
}

function onChange(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLSelectElement && target.dataset.wallSelect) {
    onSelect(target);
    return;
  }
  if (!(target instanceof HTMLInputElement) || !target.dataset.wallEdit) {
    return;
  }
  const scale = openSheetScale();
  const edit = target.dataset.wallEdit;
  const text = target.value.trim();
  if (text === (target.dataset.ppWas ?? "").trim()) {
    return;
  }
  const wallId = target.dataset.wallId ?? "";
  const openingId = target.dataset.openingId ?? "";
  if (edit === "zone-name") {
    send({ op: "zoneName", shapeId: wallId, name: text }, "Zone renamed");
    return;
  }
  if (edit === "zone-number") {
    send({ op: "zoneNumber", shapeId: wallId, number: text }, text ? `Room number is ${text}` : "Took the room number off");
    return;
  }
  if (edit === "door-number") {
    send({ op: "setOpening", shapeId: wallId, openingId, patch: { number: text } }, text ? `Door number is ${text}` : "Took the door number off");
    return;
  }
  if (edit === "thickness" || edit === "next-thickness") {
    const value = parseThickness(text, scale);
    if (value === null || value < 0.01 || value > 2) {
      refuse(target, scale ? "Type a thickness such as 6 or 4 7/8" : "Type a thickness in paper inches, such as 0.125");
      return;
    }
    if (edit === "next-thickness") {
      wallDraft.thicknessIn = value;
      repaintApp.peek()?.();
      return;
    }
    const ids = (target.dataset.wallIds ?? "").split(",").filter(Boolean);
    send({ op: "thickness", shapeIds: ids, thicknessIn: value }, "Wall thickness changed");
    return;
  }
  const zero = /^0+(?:\.0*)?\s*(?:'|"|in|ft)?$/i.test(text);
  const value = zero ? 0 : parseSpan(text, scale);
  if (value === null || (value === 0 && edit !== "offset")) {
    refuse(target, scale ? "Type a length such as 3 or 3'-0\"" : "Type a length in paper inches");
    return;
  }
  if (edit === "next-width") {
    wallDraft.openingWidthIn = value;
    repaintApp.peek()?.();
  } else if (edit === "length") {
    send({ op: "length", shapeId: wallId, lengthIn: value }, "Wall length changed");
  } else if (edit === "width") {
    send({ op: "setOpening", shapeId: wallId, openingId, patch: { widthIn: value } }, "Opening width changed");
  } else if (edit === "offset") {
    send({ op: "setOpening", shapeId: wallId, openingId, patch: { offsetIn: value + widthOf(target) / 2 } }, "Opening moved");
  }
}

function onSelect(field: HTMLSelectElement): void {
  const kind = field.dataset.wallSelect;
  if (kind === "next-kind" && isOpeningKind(field.value)) {
    wallDraft.openingKind = field.value;
    wallDraft.openingWidthIn = null;
    repaintApp.peek()?.();
  } else if (kind === "kind" && isOpeningKind(field.value)) {
    send({ op: "setOpening", shapeId: field.dataset.wallId ?? "", openingId: field.dataset.openingId ?? "", patch: { kind: field.value } }, "Opening changed");
  } else if (kind === "fill" && (field.value === "solid" || field.value === "hatch" || field.value === "none")) {
    const ids = (field.dataset.wallIds ?? "").split(",").filter(Boolean);
    send({ op: "fill", shapeIds: ids, fill: field.value }, "Wall fill changed");
  }
}

/** The opening as it is now, so a flip turns it from where it stands. */
function openingNow(wallId: string, openingId: string): Opening | null {
  const sheet: Sheet | null = openSheetNow();
  const wall = sheet?.shapes.find((shape) => shape.id === wallId);
  return wall?.geom.kind === "wall" ? (wall.geom.openings.find((o) => o.id === openingId) ?? null) : null;
}

function onClick(event: MouseEvent): void {
  const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-wall-action]") : null;
  if (!button || (button as HTMLButtonElement).disabled) {
    return;
  }
  const wallId = button.dataset.wallId ?? "";
  const openingId = button.dataset.openingId ?? "";
  const action = button.dataset.wallAction;
  if (action === "focus-opening") {
    setFocusedOpening({ wallId, openingId });
    repaintApp.peek()?.();
    return;
  }
  if (action === "delete-opening") {
    setFocusedOpening(null);
    send({ op: "deleteOpening", shapeId: wallId, openingId }, "Deleted the opening");
    return;
  }
  const opening = openingNow(wallId, openingId);
  if (!opening) {
    return;
  }
  if (action === "flip-side") {
    send({ op: "setOpening", shapeId: wallId, openingId, patch: { side: opening.side === 1 ? -1 : 1 } }, "Swing flipped");
  } else if (action === "flip-hinge") {
    send({ op: "setOpening", shapeId: wallId, openingId, patch: { hinge: opening.hinge === "start" ? "end" : "start" } }, "Hinge flipped");
  }
}

export function installWallPanelListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotWallPanel) {
    return;
  }
  marks.__plotWallPanel = true;
  document.addEventListener("change", onChange);
  document.addEventListener("click", onClick);
}
