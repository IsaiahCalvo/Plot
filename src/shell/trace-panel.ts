import type { PlotAction } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { POLYLINE_FILLS, type PolylineFill, type Shape } from "../document/shapes.ts";
import { axisWords, sheetAxisDeg, traceOf } from "../document/trace.ts";
import { armTraceOnNextTool, setMatchMode, setTraceMode } from "../sheet/draw-ui.ts";
import type { PickItem } from "../document/select.ts";

import { paintCommandPrompt } from "./command-bar.ts";

import { panelAction, ppKit } from "./selection-panel.ts";
import { icon } from "./icons.ts";

/**
 * The right panel's Trace section, under Underlay: draw the building's outline
 * over a photo, see what it squares to, and keep the photo off the print. And
 * the Fill row on picked Polygons. Words follow docs/ui/writing-rules.md.
 */

const FILL_WORD: Readonly<Record<PolylineFill | "none", string>> = { none: "None", gray: "Gray", hatch: "Hatch", white: "White" };

export function traceSectionHtml(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay) {
    return "";
  }
  const off = ppKit.canEdit() ? "" : "disabled";
  const trace = traceOf(underlay);
  const axis = sheetAxisDeg(sheet);
  const start = `<button type="button" class="p-btn" data-trace-start="${axis ?? ""}" title="Click the building's corners to draw its outline in black" ${off}>${icon("polygon", 14)}<span>Trace outline</span></button>`;
  const square =
    axis === null
      ? `<span class="pp-static">${ppKit.esc(axisWords(null))}</span>`
      : `<div class="pp-inline-actions"><span class="pp-static" data-trace-axis>${ppKit.esc(axisWords(axis))}</span><button type="button" class="pp-btn pp-btn-inline" data-trace-axis-clear title="Square your lines to the page again" ${off}>Clear</button></div>`;
  const hidden = trace.hideOnPrint === true;
  // "Hide photo when printing", as two words on Rayon's segmented toggle so it fits the panel.
  const choice = (value: "show" | "hide", label: string, tip: string): string =>
    `<button type="button" class="seg-item" data-trace-print="${value}" aria-pressed="${(value === "hide") === hidden}" title="${tip}" ${off}>${label}</button>`;
  const print = `<div class="seg pp-seg" role="group" aria-label="Photo on the PDF">${choice("show", "Photo", "The PDF prints the photo under your lines")}${choice("hide", "No photo", "Hide the photo when printing: the PDF shows only your lines, in black on white")}</div>`;
  const note =
    axis === null
      ? `<p class="pp-note">Your first traced side sets the building's angle. Your lines then square to it.</p>`
      : "";
  const rows = `
    ${ppKit.row("Outline", start)}
    ${ppKit.row("Map", `<button type="button" class="p-btn" data-map-open title="A map of the site to scale, and the building outline from OpenStreetMap" ${off}>${icon("map", 14)}<span>Map and outline…</span></button>`)}
    ${ppKit.row("Square to", square)}
    ${note}
    ${ppKit.row("PDF", print)}`;
  installTracePanelListeners();
  return ppKit.section("trace", "Trace", rows);
}

/** Fill on picked Polygons, or "" when none is picked. */
export function fillRowHtml(shapes: readonly Shape[]): string {
  const rings = shapes.filter((shape) => shape.geom.kind === "polyline" && shape.geom.closed);
  if (rings.length === 0) {
    return "";
  }
  const values = new Set(rings.map((shape) => (shape.geom.kind === "polyline" ? (shape.geom.fill ?? "none") : "none")));
  const mixed = values.size > 1;
  const now = [...values][0];
  const blank = mixed ? [{ value: "", label: "Mixed", on: true }] : [];
  const options = [...blank, ...(["none", ...POLYLINE_FILLS] as const).map((value) => ({ value, label: FILL_WORD[value], on: !mixed && value === now }))];
  const ids = ppKit.esc(rings.map((shape) => shape.id).join(","));
  const off = ppKit.canEdit() ? "" : "disabled";
  installTracePanelListeners();
  return ppKit.row("Fill", ppKit.selectBox(`data-shape-fill="${ids}" ${off}`, options, "Fill"));
}

/**
 * Line up on picked outlines over a photo: two clicks on the outline, two on
 * the photo, and the pick moves, turns and grows to match. "" otherwise.
 */
export function lineUpRowHtml(sheet: Sheet, items: readonly { kind: string; id: string }[]): string {
  const picks = items.filter((item) => item.kind === "shape" || item.kind === "device");
  const hasOutline = sheet.shapes.some((shape) => picks.some((item) => item.id === shape.id) && shape.geom.kind === "polyline" && shape.geom.closed);
  if (!sheet.viewport.underlay || !hasOutline) {
    return "";
  }
  const off = ppKit.canEdit() ? "" : "disabled";
  const ids = ppKit.esc(picks.map((item) => `${item.kind}:${item.id}`).join(","));
  installTracePanelListeners();
  return ppKit.row(
    "Line up",
    `<button type="button" class="p-btn" data-line-up="${ids}" title="Click two corners of the outline, each followed by the same corner on the photo" ${off}>${icon("move", 14)}<span>Match 2 points</span></button>`,
  );
}

/** Arms Polyline from the dock as Line up for these picks. */
export function startLineUp(items: readonly PickItem[]): boolean {
  const button = document.querySelector<HTMLButtonElement>('[data-desk-tool="polyline"]');
  if (!button || button.disabled || items.length === 0) {
    return false;
  }
  button.click();
  setMatchMode(items);
  paintCommandPrompt(document, "polyline", 0);
  return true;
}

function sheetId(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

function send(action: PlotAction, done: string): void {
  panelAction.peek()?.(action, done);
}

/** Arms Polygon from the dock, then turns it into Trace, so the dock shows Polygon lit. */
export function startTrace(sheetAxis: number | null): boolean {
  const button = document.querySelector<HTMLButtonElement>('[data-desk-tool="polygon"]');
  if (!button || button.disabled) {
    return false;
  }
  armTraceOnNextTool(sheetAxis);
  button.click();
  setTraceMode(true, sheetAxis);
  paintCommandPrompt(document, "polygon", 0);
  return true;
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const lineUp = from?.closest<HTMLElement>("[data-line-up]:not(:disabled)");
  if (lineUp) {
    const items = (lineUp.dataset.lineUp ?? "")
      .split(",")
      .map((pair) => pair.split(":"))
      .filter((pair): pair is ["shape" | "device", string] => (pair[0] === "shape" || pair[0] === "device") && Boolean(pair[1]))
      .map(([kind, id]) => ({ kind, id }));
    startLineUp(items);
    return;
  }
  const start = from?.closest<HTMLElement>("[data-trace-start]:not(:disabled)");
  if (start) {
    const axis = start.dataset.traceStart ? Number(start.dataset.traceStart) : null;
    startTrace(axis !== null && Number.isFinite(axis) ? axis : null);
    return;
  }
  if (from?.closest("[data-trace-axis-clear]:not(:disabled)")) {
    send({ type: "setUnderlayTrace", sheetId: sheetId(), trace: { axisDeg: null } }, "Your lines square to the page again");
    return;
  }
  const print = from?.closest<HTMLButtonElement>("[data-trace-print]:not(:disabled)");
  if (print && print.getAttribute("aria-pressed") !== "true") {
    const hide = print.dataset.tracePrint === "hide";

    send(
      { type: "setUnderlayTrace", sheetId: sheetId(), trace: { hideOnPrint: hide } },
      hide ? "The PDF leaves the photo out" : "The PDF prints the photo again",
    );
  }
}

function onChange(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLSelectElement) || field.dataset.shapeFill === undefined) {
    return;
  }
  const value = field.value;
  if (value !== "none" && value !== "gray" && value !== "hatch" && value !== "white") {
    return;
  }
  const shapeIds = field.dataset.shapeFill.split(",").filter(Boolean);
  send({ type: "setShapeFill", sheetId: sheetId(), shapeIds, fill: value }, value === "none" ? "Fill removed" : `Fill set to ${FILL_WORD[value].toLowerCase()}`);
}

function installTracePanelListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotTracePanel) {
    return;
  }
  marks.__plotTracePanel = true;
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
}
