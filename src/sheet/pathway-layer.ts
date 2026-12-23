import { backboneRouteLabels } from "../document/set-schedules/cable.ts";
import { runsLeavingFloor } from "../document/pathway-floors.ts";
import { haloWidthPt } from "../document/halo.ts";
import { isLayerHidden, isLayerLocked, layerColor, LAYER_PATHWAYS } from "../document/layers.ts";
import { deskFade, fadedSvg } from "../document/layer-fade.ts";
import { planTextNow } from "../document/plan-text-read.ts";
import type { PlotDocument } from "../document/model.ts";
import { pathwayDrawing, pathwayScene, type PathwayDrawing } from "../document/pathway-scene.ts";
import { followMovedDevices, planScaleOf, roundingOf, type Pathway } from "../document/pathways.ts";
import { selectionItems } from "../document/select.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import type { Point } from "../document/geom.ts";
import { markSlotDirty } from "../shell/paint-slots.ts";
import { overSection, runOverText, runsOverOn, type RunOver } from "../document/max-run.ts";
import { ENDPOINT_PX, gripPadSvg, GRIP_RING_PX, handleSize } from "./handles.ts";
import { paintLiveLengths, routeDragPillSvg } from "./cable-length-live.ts";
import { carryViewCones } from "./view-cone-layer.ts";
import { repaintRanges } from "./range-layer.ts";

/**
 * Cable pathways on the desk, from the same scene the PDF prints
 * (pathway-scene.ts), in its Layer's color. They sit over the
 * Underlay and the walls and under the Devices. The picked Pathway gets a
 * blue halo, a ring on each Device it serves, and a grip on every point.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const f = (value: number): string => value.toFixed(2);

function pathD(points: readonly Point[], px: number, close = false): string {
  return `M${points.map((p) => `${f(p.xIn * px)} ${f(p.yIn * px)}`).join("L")}${close ? "Z" : ""}`;
}

/** One Pathway as SVG. The floor keeps a hairline visible when he zooms far out. */
export function pathwaySvg(drawing: PathwayDrawing, px: number, zoom: number, color?: string): string {
  const floor = 0.75 / Math.max(zoom, 0.05);
  const strokes = drawing.strokes
    .map((stroke) => {
      const dash = stroke.dash.length ? ` stroke-dasharray="${stroke.dash.map((d) => f(d * px)).join(" ")}"` : "";
      return `<path d="${pathD(stroke.points, px)}" stroke-width="${f(Math.max(stroke.weightIn * px, floor))}"${dash} />`;
    })
    .join("");
  const fills = drawing.fills.map((ring) => `<path class="pathway-fill" d="${pathD(ring, px, true)}" />`).join("");
  // A home run on a photo wears a white edge under its line and arrow, as its words wear a halo.
  const edge = drawing.haloIn ? (weightIn: number): string => f(Math.max(weightIn * px, floor) + 2 * drawing.haloIn! * px) : null;
  const halo = edge
    ? drawing.strokes.map((stroke) => `<path class="pathway-halo" d="${pathD(stroke.points, px)}" stroke-width="${edge(stroke.weightIn)}" />`).join("") +
      drawing.fills.map((ring) => `<path class="pathway-halo" d="${pathD(ring, px, true)}" stroke-width="${edge(0)}" />`).join("")
    : "";
  const labels = drawing.labels
    .map((label) => {
      const size = (label.sizePt / 72) * px;
      const halo = (haloWidthPt(label.sizePt) / 72) * px;
      return `<text class="pathway-label${label.bold ? " is-bold" : ""}" x="${f(label.xIn * px)}" y="${f(label.yIn * px)}" font-size="${f(size)}" stroke-width="${f(halo)}">${esc(label.text)}</text>`;
    })
    .join("");
  return `<g class="pathway" data-pathway="${esc(drawing.id)}"${color ? ` style="--pathway:${esc(color)}"` : ""}>${halo}${strokes}${fills}${labels}</g>`;
}

/** The one Pathway picked on this Sheet, if exactly one is. */
export function pickedPathway(document: PlotDocument, sheet: Sheet): Pathway | null {
  const selection = document.selection;
  if (selection.kind !== "pick" || selection.sheetId !== sheet.id) return null;
  const items = selectionItems(selection);
  if (items.length !== 1 || items[0]!.kind !== "pathway") return null;
  return (sheet.pathways ?? []).find((pathway) => pathway.id === items[0]!.id) ?? null;
}

function pickedHtml(document: PlotDocument, sheet: Sheet, pathway: Pathway, px: number, zoom: number): { under: string; grips: string } {
  const under = `<path class="pathway-pick" d="${pathD(pathway.points, px)}" stroke-width="${f(handleSize(7, zoom))}" />`;
  const rings = pathway.deviceIds
    .map((id) => document.devices.find((device) => device.id === id))
    .flatMap((device) => {
      if (!device || device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) return [];
      const at = device.placement;
      const r = Math.max(at.widthIn, at.heightIn) * 0.75 * px;
      return [`<circle class="pathway-served" cx="${f(at.xIn * px)}" cy="${f(at.yIn * px)}" r="${f(r)}" stroke-width="${f(handleSize(1.5, zoom))}" />`];
    })
    .join("");
  const free = !isLayerLocked(sheet.layerStates, pathway.layerId);
  const r = handleSize(ENDPOINT_PX / 2, zoom);
  const ring = handleSize(GRIP_RING_PX, zoom);
  const shown = free ? pathway.points.map((p, i) => (gripAt(pathway.points, i) ? p : null)) : [];
  // Every pad goes under every grip, so a grip wins a direct hit where two pads overlap.
  const pads = shown.map((p, i) => (p ? gripPadSvg(`data-pathway-grip="${esc(pathway.id)}" data-index="${i}"`, p.xIn * px, p.yIn * px, ENDPOINT_PX, zoom) : "")).join("");
  const grips = free
    ? pads +
      shown
        .map((p, i) =>
          !p
            ? ""
            : `<circle class="handle handle-endpoint pathway-grip" data-pathway-grip="${esc(pathway.id)}" data-index="${i}" cx="${f(p.xIn * px)}" cy="${f(p.yIn * px)}" r="${f(r)}" stroke-width="${f(ring)}"><title>Drag to move this point. Shift snaps to 15°.</title></circle>`)
        .join("")
    : "";
  // While a point is dragged, its route's length rides beside it (cable-length-live.ts).
  return { under: under + rings, grips: grips + routeDragPillSvg(pathway.id, pathway.points, sheet, px, zoom) };
}

/** Degrees a curved route may turn at a point and still read as one smooth curve. */
const SMOOTH_TURN_DEG = 20;

/**
 * Whether a point gets a grip. A clicked route has few points and every one
 * gets one. A freehand or arc route is laid down as many close points; a grip
 * on each would bury the curve, so there only its ends and its real corners do.
 */
function gripAt(points: readonly Point[], i: number): boolean {
  if (points.length <= 12 || i === 0 || i === points.length - 1) return true;
  const a = points[i - 1]!;
  const b = points[i]!;
  const c = points[i + 1]!;
  const turn = Math.abs(Math.atan2(c.yIn - b.yIn, c.xIn - b.xIn) - Math.atan2(b.yIn - a.yIn, b.xIn - a.xIn));
  const deg = (Math.min(turn, Math.PI * 2 - turn) * 180) / Math.PI;
  return deg > SMOOTH_TURN_DEG;
}

/**
 * Runs too long for their cable: the route past the limit in red, a dot where
 * the cable runs out, and on hover how far over it is (max-run.ts). No scale,
 * no lengths, so nothing shows.
 */
/** The job as it stood at the press of a handle drag: full paints in the drag read the too-long runs from it. */
let overHeld: { document: PlotDocument; sheet: Sheet } | null = null;

/** Hold (or let go of) the too-long marks for the frames of a handle drag that paint the whole desk. */
export function holdOverRuns(from: { document: PlotDocument; sheet: Sheet } | null): void {
  overHeld = from;
}

/**
 * While a quick edit's pages are owed (main.ts `pagesLate`), a full paint keeps the too-long marks it last worked out:
 * they read every cable's length, 250 ms of the paint after each nudge on a job of 1,825 Devices. The save that lays
 * the pages out works the cables out anyway, then asks whether the marks changed (`overRunsOwed`).
 */
let marksLate: () => boolean = () => false;
let lastMarks: { sheet: Sheet; runs: readonly RunOver[] } | null = null;
let marksStale = false;

export function setOverRunsLate(late: () => boolean): void {
  marksLate = late;
}

/** After the late pages settle: true when the marks on screen are older than the job and have changed since. */
export function overRunsOwed(document: PlotDocument, sheet: Sheet | null | undefined): boolean {
  if (!marksStale) return false;
  marksStale = false;
  if (!sheet || !lastMarks || lastMarks.sheet.id !== sheet.id) return false;
  return JSON.stringify(runsOverOn(document, sheet)) !== JSON.stringify(lastMarks.runs);
}

/** The too-long runs a full paint marks: this job's, or the last ones worked out while the pages are owed. */
function markedRuns(document: PlotDocument, sheet: Sheet): readonly RunOver[] {
  if (lastMarks?.sheet.id === sheet.id && marksLate()) marksStale = true;
  else lastMarks = { sheet, runs: runsOverOn(document, sheet) };
  return lastMarks.runs;
}

function overRunsSvg(document: PlotDocument, sheet: Sheet, px: number, zoom: number, given?: { document: PlotDocument; sheet: Sheet }): string {
  const scale = planScaleOf(sheet);
  if (!scale) return "";
  const known = given ?? (overHeld?.sheet.id === sheet.id ? overHeld : undefined);
  // `known`: which runs are over is read from the job as it stood (one cached answer), and drawn on
  // the routes as they are now. Asking again each frame of a Device drag read the whole Cable
  // Schedule: 7 ms of every frame with 46 Devices, and a drag at 48 frames a second (2026-11-09).
  return (known ? runsOverOn(known.document, known.sheet) : markedRuns(document, sheet))
    .flatMap((over) => {
      const pathway = sheet.pathways?.find((item) => item.id === over.pathwayId);
      const device = document.devices.find((item) => item.id === over.deviceId);
      if (!pathway || !device || device.placement.kind !== "placed") return [];
      const section = overSection(pathway, device.placement, over.maxFt, scale);
      if (section.length < 2) return [];
      const d = pathD(section, px);
      const tip = esc(runOverText(over));
      const start = section[0]!;
      return [
        `<g class="pathway-over" data-run-over="${esc(over.deviceId)}" data-tip="${tip}" aria-label="${tip}">` +
          `<path class="pathway-over-hit" d="${d}" stroke-width="${f(handleSize(10, zoom))}" />` +
          `<path class="pathway-over-line" d="${d}" stroke-width="${f(Math.max(0.03 * px, handleSize(2.5, zoom)))}" />` +
          `<circle class="pathway-over-stop" cx="${f(start.xIn * px)}" cy="${f(start.yIn * px)}" r="${f(handleSize(4, zoom))}" />` +
          `</g>`,
      ];
    })
    .join("");
}

export function renderPathwayLayerHtml(input: { document: PlotDocument; sheet: Sheet; pxPerIn: number; zoom?: number; overFrom?: { document: PlotDocument; sheet: Sheet } }): string {
  const { document, sheet, pxPerIn: px } = input;
  // Each route keeps to its own Layer (Pathways, Home runs): the scene leaves the hidden ones out.
  if (!sheet.pathways?.some((pathway) => !isLayerHidden(sheet.layerStates, pathway.layerId))) return "";
  const zoom = input.zoom ?? 1;
  const view = viewportBoxInches(sheet);
  const box = `viewBox="0 0 ${view.w * px} ${view.h * px}"`;
  const style = `style="--pathway:${esc(layerColor(LAYER_PATHWAYS, document.layers))}"`;
  const picked = pickedPathway(document, sheet);
  const extra = picked ? pickedHtml(document, sheet, picked, px, zoom) : { under: "", grips: "" };
  // Each route at its own Layer's opacity (layer-fade.ts), as print-pathways.ts prints it.
  const layerOf = new Map((sheet.pathways ?? []).map((pathway) => [pathway.id, pathway.layerId]));
  // And in its own Layer's color: a home run drew in the Pathways color, so the Home runs swatch did nothing (KAL-972).
  const colorOf = (id: string): string | undefined => {
    const layerId = layerOf.get(id);
    return layerId && layerId !== LAYER_PATHWAYS ? layerColor(layerId, document.layers) : undefined;
  };
  const body = pathwayScene(sheet, document.devices, runsLeavingFloor(document, sheet), planTextNow(sheet) ?? [], backboneRouteLabels(document as never, sheet.id)).map((drawing) => fadedSvg(pathwaySvg(drawing, px, zoom, colorOf(drawing.id)), deskFade(layerOf.get(drawing.id)))).join("");
  const over = overRunsSvg(document, sheet, px, zoom, input.overFrom);
  const layer = `<svg class="pathway-layer" data-pathway-layer ${box} ${style} aria-hidden="true">${extra.under}${body}${over}</svg>`;
  const grips = extra.grips ? `<svg class="pathway-grips" data-pathway-grips ${box}>${extra.grips}</svg>` : "";
  return layer + grips;
}

/** The draft while he draws: the real look of the kind he picked, so the route reads before it is placed. */
export function pathwayDraftSvg(draft: Pathway, sheet: Sheet, color: string, px: number, zoom: number): string {
  return `<g class="pathway-draft" style="--pathway:${esc(color)}">${pathwaySvg(pathwayDrawing(draft, planScaleOf(sheet)), px, zoom)}</g>`;
}

/**
 * Repaint only the Pathways during a point drag. A full paint would end the
 * drag's one undo step, so the frames swap these layers in place and the
 * release paints the rest (main.ts `dragWrite`).
 */
export function repaintPathways(input: { document: PlotDocument; sheet: Sheet; pxPerIn: number; zoom: number; overFrom?: { document: PlotDocument; sheet: Sheet } }): void {
  const layer = document.querySelector("[data-pathway-layer]");
  const host = layer?.parentElement;
  if (!layer || !host) return;
  const template = document.createElement("template");
  template.innerHTML = renderPathwayLayerHtml(input);
  const grips = host.querySelector("[data-pathway-grips]");
  layer.before(template.content);
  layer.remove();
  grips?.remove();
  markSlotDirty("pathways");
  // The panel's lengths follow the drag, not just the release.
  paintLiveLengths(document, input.sheet, input.document.devices, roundingOf(input.document), input.document);
}

/**
 * A Device drag's frame: the routes, camera views and coverage as they will be
 * on release. A point on a served Device follows it, and a route picked with
 * the Devices rides along, so the cable never lags the symbol (Rayon moves
 * attached geometry live). A view left behind jumped across the plan on the
 * release. A zero move paints them all back as they are. A corner drag hands over
 * the document with the Device at its new size, as `moved`.
 */
export function previewDeviceDrag(input: { document: PlotDocument; sheet: Sheet; ids: readonly string[]; dxIn: number; dyIn: number; copy?: boolean; moved?: PlotDocument; pxPerIn: number; zoom: number }): void {
  const { document: doc, sheet } = input;
  const ids = new Set(input.ids);
  const carries = (layer: string, attr: string): boolean => [...document.querySelectorAll(`[${layer}] [${attr}]`)].some((node) => ids.has(node.getAttribute(attr) ?? ""));
  const cones = carries("data-view-cone-layer", "data-cone-device");
  const ranges = carries("data-range-layer", "data-range-device");
  if (!sheet.pathways?.length && !cones && !ranges) return;
  const devices = doc.devices.map((device) =>
    ids.has(device.id) && device.placement.kind === "placed" ? { ...device, placement: { ...device.placement, xIn: device.placement.xIn + input.dxIn, yIn: device.placement.yIn + input.dyIn } } : device,
  );
  const moved = input.moved ?? { ...doc, devices };
  if (cones) carryViewCones({ ...input, ids, moved, still: Boolean(input.moved) });
  if (ranges) repaintRanges({ ...input, document: moved });
  if (!sheet.pathways?.length) return;
  const riding = new Set(selectionItems(doc.selection).filter((item) => item.kind === "pathway").map((item) => item.id));
  const carried: Sheet = riding.size
    ? { ...sheet, pathways: sheet.pathways.map((pathway) => (riding.has(pathway.id) ? { ...pathway, points: pathway.points.map((p) => ({ xIn: p.xIn + input.dxIn, yIn: p.yIn + input.dyIn })) } : pathway)) }
    : sheet;
  const followed = followMovedDevices([carried], new Map([[sheet.id, sheet]]), doc.devices, devices)?.[0] ?? carried;
  // The too-long marks ride the moving routes; which runs are too long is settled again on release.
  repaintPathways({ document: moved, sheet: followed, pxPerIn: input.pxPerIn, zoom: input.zoom, overFrom: { document: doc, sheet } });
}
