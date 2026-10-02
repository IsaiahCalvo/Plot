import { defaultMatchTarget } from "../document/match-line-actions.ts";
import type { PlotDocument } from "../document/model.ts";
import type { PickItem } from "../document/select.ts";
import type { Shape } from "../document/shapes.ts";
import { authoredSheets, drawingNumber, findSheet, type Sheet } from "../document/sheet.ts";
import type { MatchLineGeom } from "../document/match-lines.ts";
import { icon } from "../shell/icons.ts";
import { panelAction, ppKit } from "../shell/selection-panel.ts";
import { sheetHost, sheetTitle } from "./sheet-manage.ts";

/**
 * The right panel for a match line, and for the next one while the tool is
 * armed: which Sheet the plan carries on to, and a button that opens it. A
 * click on the label on the desk opens it too (bound here, once).
 */

/** The Sheet he picked for the next match line; null takes the next plan Sheet. */
let nextTarget: string | null = null;

/** The Sheets a match line can point to: every Sheet he authors but this one. */
function targetChoices(document: PlotDocument, sheetId: string): Sheet[] {
  return authoredSheets(document).filter((sheet) => sheet.id !== sheetId);
}

/** The Sheet a new match line on `sheetId` points to: his pick, else the next floor plan Sheet. */
export function nextMatchTarget(document: PlotDocument, sheetId: string): string | null {
  const choices = targetChoices(document, sheetId);
  if (nextTarget && choices.some((sheet) => sheet.id === nextTarget)) return nextTarget;
  return defaultMatchTarget(authoredSheets(document), sheetId);
}

function targetSelect(document: PlotDocument, sheetId: string, current: string | null, attrs: string): string {
  const choices = targetChoices(document, sheetId);
  const gone = current && !choices.some((sheet) => sheet.id === current);
  const options = [
    { value: "", label: gone ? "None (that Sheet is gone)" : "None", on: !current || Boolean(gone) },
    ...choices.map((sheet) => ({ value: sheet.id, label: `${drawingNumber(sheet.id)} · ${sheetTitle(sheet)}`, on: sheet.id === current })),
  ];
  return ppKit.selectBox(`${attrs} ${ppKit.canEdit() ? "" : "disabled"}`, options, "Sheet the plan carries on to");
}

function gotoButton(target: string | null, document: PlotDocument): string {
  if (!target || !findSheet(document, target)) return "";
  return `<div class="pp-actions"><button type="button" class="pp-btn" data-match-goto="${ppKit.esc(target)}">${icon("sheet", 14)}Go to ${ppKit.esc(drawingNumber(target))}</button></div>`;
}

/** The body for one picked match line. Null leaves the pick to the other panels. */
export function matchLinePanelBody(document: PlotDocument, sheet: Sheet, items: readonly PickItem[]): string | null {
  installMatchLineListeners();
  const shape = items.length === 1 && items[0]!.kind === "shape" ? sheet.shapes.find((item) => item.id === items[0]!.id) : undefined;
  if (shape?.geom.kind !== "matchline") return null;
  const line = shape as Shape & { readonly geom: MatchLineGeom };
  const target = line.geom.targetSheetId;
  const rows = `
    ${ppKit.row("See Sheet", targetSelect(document, sheet.id, target, `data-match-target="${ppKit.esc(line.id)}"`))}
    ${ppKit.row("Layer", ppKit.layerValue(document, line.layerId, [{ kind: "shape", id: line.id }]))}`;
  return `
    ${ppKit.section("selection", "Selection", rows, `<span class="pp-kind">Match line</span>`)}
    ${gotoButton(target, document)}
    ${ppKit.deleteRow()}`;
}

/** "Next match line" while the tool is armed: the Sheet it will point to. */
export function matchLineToolBody(document: PlotDocument, sheet: Sheet | null): string {
  installMatchLineListeners();
  if (!sheet) return "";
  const rows = `
    ${ppKit.row("See Sheet", targetSelect(document, sheet.id, nextMatchTarget(document, sheet.id), "data-match-next"))}
    <p class="pp-empty">Click two points where this plan stops. The label names the Sheet that picks up.</p>`;
  return ppKit.section("next", "Next match line", rows);
}

function sheetIdNow(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

function onChange(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLSelectElement)) return;
  if (field.dataset.matchNext !== undefined) {
    nextTarget = field.value || null;
    return;
  }
  const shapeId = field.dataset.matchTarget;
  if (!shapeId) return;
  const targetSheetId = field.value || null;
  const said = targetSheetId ? `Match line points to ${drawingNumber(targetSheetId)}` : "Match line points to no Sheet";
  panelAction.peek()?.({ type: "setMatchLineTarget", sheetId: sheetIdNow(), shapeId, targetSheetId }, said);
}

/** A press and release on a label without a drag opens its Sheet; a drag still moves the line. */
let press: { id: string; x: number; y: number } | null = null;

function onPointerDown(event: PointerEvent): void {
  const label = event.target instanceof Element ? event.target.closest<SVGElement>(".desk[data-tool='select'] [data-match-goto]") : null;
  press = label && event.button === 0 ? { id: label.getAttribute("data-match-goto") ?? "", x: event.clientX, y: event.clientY } : null;
}

function onPointerUp(event: PointerEvent): void {
  const was = press;
  press = null;
  if (!was?.id || Math.hypot(event.clientX - was.x, event.clientY - was.y) > 4) return;
  openTarget(was.id);
}

function onClick(event: MouseEvent): void {
  const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button[data-match-goto]") : null;
  if (button) openTarget(button.dataset.matchGoto ?? "");
}

function openTarget(sheetId: string): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc || !findSheet(doc, sheetId)) return;
  host.open(sheetId);
}

export function installMatchLineListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotMatchLinePanel) return;
  marks.__plotMatchLinePanel = true;
  document.addEventListener("change", onChange);
  document.addEventListener("click", onClick);
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("pointerup", onPointerUp, true);
}
