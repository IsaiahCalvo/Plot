import { armTool, repaintApp } from "../shell/contracts.ts";
import { sayAtField } from "../shell/field-guard.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { DEFAULT_POLYGON_SIDES, MAX_POLYGON_SIDES, MIN_POLYGON_SIDES, parseSides, type PolygonFit } from "../document/regular-shapes.ts";
import { isTraceMode, clearDrawPoints, type DeskTool } from "./draw-ui.ts";

/**
 * Rayon's June 2026 drafting choices as in-command toggles, the way Circle
 * and Arc offer theirs: Rectangle by 2 corners or 3 points (AutoCAD's RECTANG
 * 3P), and Polygon free or regular (AutoCAD's POLYGON, Inscribed or
 * Circumscribed, with a side count). They hold for the next shape too, as
 * AutoCAD's system variables do.
 */
export type RectangleBy = "corners" | "3point";
export type PolygonBy = "free" | PolygonFit;

export const rectangleDraft: { by: RectangleBy } = { by: "corners" };
export const polygonDraft: { by: PolygonBy; sides: number } = { by: "free", sides: DEFAULT_POLYGON_SIDES };

const RECTANGLE_ITEMS: readonly (readonly [RectangleBy, string, string])[] = [
  ["corners", "2 corners", "Click two opposite corners"],
  ["3point", "3 points", "Click both ends of one side, then set the height"],
];
const POLYGON_ITEMS: readonly (readonly [PolygonBy, string, string])[] = [
  ["free", "Free", "Click each corner"],
  ["inscribed", "Inscribed", "Equal sides. The radius runs to a corner"],
  ["circumscribed", "Circumscribed", "Equal sides. The radius runs to the middle of a side"],
];

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function seg(attr: string, label: string, items: readonly (readonly [string, string, string])[], on: string): string {
  return `<div class="seg" role="group" aria-label="${esc(label)}">${items
    .map(([value, word, tip]) => `<button type="button" class="seg-item" ${attr}="${value}" aria-pressed="${on === value}" data-tip="${esc(tip)}" aria-label="${esc(`${word}: ${tip}`)}">${esc(word)}</button>`)
    .join("")}</div>`;
}

/** True while the Rectangle draws by one side and a height. */
export function rectangleByThree(tool: string): boolean {
  return tool === "rectangle" && rectangleDraft.by === "3point";
}

/** True while the Polygon draws a regular one (Trace always draws free). */
export function polygonIsRegular(tool: string): boolean {
  return tool === "polygon" && polygonDraft.by !== "free" && !isTraceMode();
}

export function shapeModesHtml(tool: DeskTool): string {
  if (tool === "rectangle") return seg("data-rectangle-by", "Rectangle by", RECTANGLE_ITEMS, rectangleDraft.by);
  if (tool === "polygon" && !isTraceMode()) return seg("data-polygon-by", "Polygon", POLYGON_ITEMS, polygonDraft.by);
  return "";
}

/** The Distance pill's word for this step: what a typed number sets. */
export function shapeDistanceLabel(tool: DeskTool, pending: number): string | null {
  if (rectangleByThree(tool)) return pending >= 2 ? "Height" : "Length";
  if (polygonIsRegular(tool)) return "Radius";
  return null;
}

function spanPills(tool: DeskTool, pending: number, scaled: boolean): string {
  const label = shapeDistanceLabel(tool, pending) ?? "Distance";
  const unit = scaled ? "ft/in" : "in";
  const angle = `<label class="arg-pill" ${label === "Height" ? "hidden" : ""}><span class="arg-label">Angle</span><input data-command-angle data-kind="degrees" inputmode="decimal" autocomplete="off" spellcheck="false" /><span class="arg-unit">°</span></label>`;
  return `<span class="arg-run" data-command-fields ${pending > 0 ? "" : "hidden"}><label class="arg-pill"><span class="arg-label" data-command-distance-label>${esc(label)}</span><input data-command-distance data-kind="point" inputmode="decimal" autocomplete="off" spellcheck="false" /><span class="arg-unit">${unit}</span></label>${angle}</span>`;
}

/** The args card for a 3-point Rectangle or a regular Polygon, or null for every other case. */
export function shapeArgsCardHtml(tool: DeskTool, pending: number, scaled: boolean): string | null {
  if (rectangleByThree(tool)) return `<div class="command-card command-args">${spanPills(tool, pending, scaled)}</div>`;
  if (!polygonIsRegular(tool)) return null;
  const sides = `<label class="arg-pill"><span class="arg-label">Sides</span><input data-polygon-sides data-kind="whole" inputmode="numeric" autocomplete="off" spellcheck="false" value="${polygonDraft.sides}" data-was="${polygonDraft.sides}" /></label>`;
  return `<div class="command-card command-args">${sides}${spanPills(tool, pending, scaled)}</div>`;
}

function readSides(field: HTMLInputElement): void {
  if (field.value.trim() === (field.dataset.was ?? "").trim()) return;
  const sides = parseSides(field.value);
  if (sides === null) {
    field.value = field.dataset.was ?? String(polygonDraft.sides);
    field.select();
    sayAtField(field, `Type a whole number of sides from ${MIN_POLYGON_SIDES} to ${MAX_POLYGON_SIDES}`);
    return;
  }
  polygonDraft.sides = sides;
  field.value = String(sides);
  field.dataset.was = field.value;
  repaintApp.peek()?.();
}

const isSides = (target: EventTarget | null): target is HTMLInputElement => target instanceof HTMLInputElement && target.dataset.polygonSides !== undefined;

/** A new choice starts the shape over, as a new Circle method does. */
function choose(apply: () => void): void {
  apply();
  clearDrawPoints();
  repaintApp.peek()?.();
}

/** Delegated once on the document, so a repaint between keypress and read cannot lose the value. */
export function installShapeCommandListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotShapeCommand) return;
  marks.__plotShapeCommand = true;
  document.addEventListener("change", (event) => {
    if (isSides(event.target)) readSides(event.target);
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (isSides(event.target) && event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        readSides(event.target);
      }
    },
    true,
  );
  document.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    const rect = from?.closest<HTMLElement>("[data-rectangle-by]")?.dataset.rectangleBy;
    if (rect === "corners" || rect === "3point") return choose(() => (rectangleDraft.by = rect));
    const poly = from?.closest<HTMLElement>("[data-polygon-by]")?.dataset.polygonBy;
    if (poly === "free" || poly === "inscribed" || poly === "circumscribed") choose(() => (polygonDraft.by = poly));
  });
}

let registered = false;

/** AutoCAD's POLYGON (a regular polygon) and Rectangle by 3 points, on the command line and in Search. */
export function installShapeCommands(): void {
  if (registered) return;
  registered = true;
  const arm = (tool: DeskTool, apply: () => void) => () => {
    apply();
    clearDrawPoints();
    armTool.peek()?.(tool);
    repaintApp.peek()?.();
  };
  registerCommand({
    id: "tool:polygon-regular",
    label: "Regular polygon",
    icon: "polygon",
    alias: "POLYGON",
    words: "pol polygon regular equal sides hexagon triangle octagon pentagon inscribed circumscribed",
    run: arm("polygon", () => {
      if (polygonDraft.by === "free") polygonDraft.by = "inscribed";
    }),
    enabled: () => armTool.peek() !== null,
  });
  registerCommand({
    id: "tool:rectangle-3point",
    label: "Rectangle by 3 points",
    icon: "square",
    words: "rec rectang rectangle 3p three points turned rotated angle box",
    run: arm("rectangle", () => (rectangleDraft.by = "3point")),
    enabled: () => armTool.peek() !== null,
  });
}
