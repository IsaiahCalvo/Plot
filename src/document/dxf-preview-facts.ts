import type { PageDxf } from "./dxf-page.ts";
import { dxfRecords, dxfSections, readDxfTags } from "./dxf-tags.ts";
import { fillOf } from "./fill-style.ts";
import { hatchPattern } from "./hatch.ts";
import { cleanLayerOpacity, defaultLayers } from "./layers.ts";
import type { PlotDocument } from "./model.ts";
import { findSheet, viewportBoxInches, type Sheet } from "./sheet.ts";
import type { Shape } from "./shapes.ts";
import { textBackgroundOf } from "./text-background.ts";
import { sheetPlanScale } from "./view-cone-resolve.ts";

/**
 * What the DXF preview says under its two pictures (Rayon "Fit and Finish",
 * Oct '26: look before you send): what the file leaves out, what comes out
 * different in CAD, how many layers and entities it holds, and its units.
 * Worked out from the Page's data and the file Plot is about to write.
 */

export type DxfFileCounts = { readonly layers: number; readonly entities: number; readonly blocks: number };

export type DxfPreviewFacts = {
  readonly units: string;
  readonly counts: DxfFileCounts;
  readonly leftOut: readonly string[];
  readonly changed: readonly string[];
};

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** Count what a DXF holds: its layers, the entities in model space, and its own blocks (not the two space blocks). */
export function dxfFileCounts(text: string): DxfFileCounts {
  const sections = dxfSections(readDxfTags(new TextEncoder().encode(text)));
  const layers = dxfRecords(sections.get("TABLES") ?? []).filter((r) => r.type === "LAYER").length;
  const entities = dxfRecords(sections.get("ENTITIES") ?? []).length;
  const blocks = dxfRecords(sections.get("BLOCKS") ?? []).filter((r) => r.type === "BLOCK" && !String(r.tags.find((t) => t.code === 2)?.value ?? "").startsWith("*")).length;
  return { layers, entities, blocks };
}

/**
 * A point of the file back on the Page, in Page inches from its top left: the
 * inverse of dxf-page.ts's frame, so the read-back file lays over the printed Page.
 */
export function dxfToPage(sheet: Sheet): (x: number, y: number) => { xIn: number; yIn: number } {
  const view = viewportBoxInches(sheet);
  const k = sheetPlanScale(sheet);
  if (k && k > 0 && Number.isFinite(k)) return (x, y) => ({ xIn: view.x + x * k, yIn: view.y + view.h - y * k });
  const paperH = sheet.template.paper.heightIn;
  return (x, y) => ({ xIn: x, yIn: paperH - y });
}

const isWords = (shape: Shape): boolean => (shape.geom.kind === "text" || shape.geom.kind === "callout") && shape.geom.text.trim() !== "";

/** The Layers a Page draws on: its Shapes', its runs' and its placed Blocks'. */
function layersOnPage(document: PlotDocument, sheet: Sheet): Set<string> {
  const ids = new Set<string>(sheet.shapes.map((shape) => shape.layerId));
  for (const run of sheet.pathways ?? []) ids.add(run.layerId);
  for (const device of document.devices) if (device.placement.kind === "placed" && device.placement.sheetId === sheet.id) ids.add(device.layerId);
  return ids;
}

function changesOf(document: PlotDocument, sheet: Sheet): string[] {
  const shapes = sheet.shapes.filter((shape) => !shape.wipeout && shape.geom.kind !== "image");
  const out: string[] = [];
  const seeThrough = shapes.filter((shape) => {
    const fill = fillOf(shape);
    return (shape.stroke.opacity ?? 1) < 1 || (fill.kind !== "none" && ((fill.opacity ?? 1) < 1 || (fill.kind === "hatch" && (fill.under?.opacity ?? 1) < 1)));
  }).length;
  if (seeThrough) out.push(`${plural(seeThrough, "see-through fill or line", "see-through fills or lines")} come${seeThrough === 1 ? "s" : ""} out solid.`);
  const known = [...document.layers, ...defaultLayers().filter((one) => !document.layers.some((own) => own.id === one.id))];
  const used = layersOnPage(document, sheet);
  const faded = known.filter((layer) => used.has(layer.id) && cleanLayerOpacity(layer.opacity) < 1).map((layer) => layer.name);
  if (faded.length) out.push(`${faded.join(", ")} ${faded.length === 1 ? "is" : "are"} faded here, but CAD draws ${faded.length === 1 ? "it" : "them"} at full strength.`);
  const words = shapes.filter(isWords);
  const otherFont = words.filter((shape) => shape.geom.kind === "text" && shape.geom.family !== undefined && shape.geom.family !== "arial").length;
  if (otherFont) out.push(`${plural(otherFont, "text box", "text boxes")} come${otherFont === 1 ? "s" : ""} out in Arial, so lines may wrap in other places.`);
  // A Text box with no weight prints bold (shapes.ts); MTEXT goes out plain.
  const bold = words.filter((shape) => shape.geom.kind === "text" && (shape.geom.face ? shape.geom.face === "bold" : shape.geom.weight !== "regular")).length;
  if (bold) out.push(`${plural(bold, "text box", "text boxes")} ${bold === 1 ? "is" : "are"} bold here and regular in CAD.`);
  const knockouts = words.filter((shape) => {
    const background = textBackgroundOf(shape.geom as Extract<Shape["geom"], { kind: "text" | "callout" }>);
    return background === "white" || background === "border";
  }).length;
  if (knockouts) out.push(`The white box behind ${plural(knockouts, "text box", "text boxes")} is left out, so lines under the words show.`);
  const curves = shapes.filter((shape) => shape.geom.kind === "curve" || shape.geom.kind === "pen" || shape.geom.kind === "cloud" || shape.border === "cloud").length;
  if (curves) out.push(`${plural(curves, "curve or cloud", "curves and clouds")} become${curves === 1 ? "s" : ""} short straight lines.`);
  const dims = shapes.filter((shape) => shape.geom.kind === "dimension").length;
  if (dims) out.push(`${plural(dims, "Dimension")} become${dims === 1 ? "s" : ""} plain lines and text, so ${dims === 1 ? "it doesn't" : "they don't"} update in CAD.`);
  const unnamed = sheet.shapes.filter((shape) => {
    const fill = fillOf(shape);
    return fill.kind === "hatch" && !hatchPattern(fill.pattern);
  }).length;
  if (unnamed) out.push(`${plural(unnamed, "hatch", "hatches")} with no CAD pattern come${unnamed === 1 ? "s" : ""} out as solid fill.`);
  return out;
}

/** The words under the preview, from the Page and the file about to be written. */
export function dxfPreviewFacts(document: PlotDocument, sheetId: string, dxf: PageDxf): DxfPreviewFacts {
  const sheet = findSheet(document, sheetId);
  if (!sheet) throw new Error("That Page is not in this job.");
  const { report } = dxf;
  const skipped = (what: string): number => report.skipped[what] ?? 0;
  const leftOut = [
    ...(sheet.viewport.underlay ? ["The floor plan under your work. Send its file along."] : []),
    ...(skipped("picture") ? [`${plural(skipped("picture"), "picture")}.`] : []),
    ...(skipped("Wipeout") ? [`${plural(skipped("Wipeout"), "Wipeout")}.`] : []),
    ...(skipped("Block with no symbol") ? [`${plural(skipped("Block with no symbol"), "Block")} with no symbol.`] : []),
    "The title block, Notes, Markers and view cones.",
  ];
  const units = report.units === "real"
    ? `Feet and inches at ${report.scale ?? "the Page's scale"}. One unit is one inch of the building.`
    : "Inches on the paper, since this Page has no Drawing Scale.";
  return { units, counts: dxfFileCounts(dxf.text), leftOut, changed: changesOf(document, sheet) };
}
