import type { Block, Device, Stencil } from "./device.ts";
import { drawLineOn, drawTextOn } from "./draw.ts";
import { glueTo } from "./line-glue.ts";
import type { Shape } from "./shapes.ts";
import { deviceField } from "./device.ts";
import { shapeTextHeightIn } from "./print-text.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { withTextBackground } from "./text-background.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * The system diagram (Schneider's SEC-D01): a network bar with a box for each
 * product joined to it, seeded once on a Sheet he adds himself, from plain
 * Shapes he can move, retype and delete with the draw tools; Plot never
 * touches it again. The page Plot draws and keeps up to date from the job is
 * system-page/diagram-sheets.ts; adding this starter takes that page's place.
 */

export const SYSTEM_DIAGRAM_SECTION = "C";
export const SYSTEM_DIAGRAM_TITLE = "System Diagram";
export const NETWORK_LABEL = "Network";
export const EMPTY_NOTE =
  "This job has no Devices yet. Type a product in each box. Move, copy or delete boxes and lines with the draw tools.";
export const EMPTY_BOXES: readonly { readonly label: string; readonly side: Side }[] = [
  { label: "Server", side: "above" },
  { label: "Workstation", side: "above" },
  { label: "Cameras", side: "below" },
  { label: "Card readers", side: "below" },
  { label: "Intercoms", side: "below" },
];

export type Side = "above" | "below";
export type DiagramProduct = { readonly label: string; readonly count: number; readonly side: Side };

export type SystemDiagramHost = {
  readonly devices: readonly Device[];
  readonly stencil: Stencil;
  readonly typicals?: readonly Typical[];
};

/** Head-end gear sits above the bar, as in SEC-D01; field devices sit below it. */
const HEAD_END = /\b(acp|panel|controller|server|switch|nvr|gateway|power supply|workstation|head ?end)\b/i;

function categoryName(stencil: Stencil, block: Block | undefined): string {
  if (!block?.categoryId) return "";
  return stencil.categories.find((item) => item.id === block.categoryId)?.name ?? "";
}

function isFurniture(stencil: Stencil, block: Block | undefined): boolean {
  return block?.categoryId === "furniture" || /furniture/i.test(categoryName(stencil, block));
}

/** What a Device is, in the words a product box uses: its model, else its Typical, else its Category. */
export function productLabel(host: SystemDiagramHost, device: Device): string {
  const model = deviceField(device, "model").trim();
  if (model) return model;
  const typical = deviceTypical({ typicals: host.typicals ?? [], stencil: host.stencil }, device);
  const subtitle = typical?.subtitle.trim();
  if (subtitle) return subtitle;
  const block = host.stencil.blocks.find((item) => item.id === device.blockId);
  return categoryName(host.stencil, block) || block?.name || "Device";
}

function sideOf(host: SystemDiagramHost, device: Device, label: string): Side {
  const block = host.stencil.blocks.find((item) => item.id === device.blockId);
  const words = `${label} ${block?.name ?? ""} ${categoryName(host.stencil, block)}`;
  return block?.categoryId === "acp" || block?.categoryId === "switches" || HEAD_END.test(words) ? "above" : "below";
}

/** One entry per product in the job, with how many Devices are that product. Furniture is left out. */
export function diagramProducts(host: SystemDiagramHost): DiagramProduct[] {
  const byKey = new Map<string, { label: string; count: number; side: Side }>();
  for (const device of host.devices) {
    const block = host.stencil.blocks.find((item) => item.id === device.blockId);
    if (isFurniture(host.stencil, block)) continue;
    const label = productLabel(host, device);
    const key = label.toLowerCase();
    const hit = byKey.get(key);
    if (hit) hit.count += 1;
    else byKey.set(key, { label, count: 1, side: sideOf(host, device, label) });
  }
  return [...byKey.values()].sort((a, b) => (a.side === b.side ? a.label.localeCompare(b.label) : a.side === "above" ? -1 : 1));
}

/** The words in a product's box: "Verkada CD43 dome camera (12)". */
export function boxText(product: Pick<DiagramProduct, "label" | "count">): string {
  return product.count > 0 ? `${product.label} (${product.count})` : product.label;
}

export const BOX_WIDTH_IN = 2.6;
/** Tall enough to read as a box on Arch D, with room for a second line he types. */
const BOX_MIN_HEIGHT_IN = 0.6;
const SLOT_IN = 3.2;
const BAR_WEIGHT_IN = 0.12;
const LINK_WEIGHT_IN = 0.03;
/** The boxes' and label's words: half again the plain Text box, so they read on an Arch D print. */
export const DIAGRAM_TEXT_PT = 15;
/** From the bar to the near edge of the first row of boxes, and between rows. */
const GAP_IN = 1.6;
const ROW_STEP_IN = 2.2;

type Placed = { readonly text: string; readonly side: Side; readonly cx: number; readonly row: number };

/** Boxes in rows along the bar; a second row sits half a slot over, so its lines pass between the first row's boxes. */
export function placeBoxes(products: readonly DiagramProduct[], barStart: number, barEnd: number): Placed[] {
  const perRow = Math.max(1, Math.floor((barEnd - barStart) / SLOT_IN));
  const placed: Placed[] = [];
  for (const side of ["above", "below"] as const) {
    const mine = products.filter((item) => item.side === side);
    mine.forEach((product, index) => {
      const row = Math.floor(index / perRow);
      const inRow = Math.min(perRow, mine.length - row * perRow);
      const span = inRow * SLOT_IN;
      const left = (barStart + barEnd) / 2 - span / 2 + (row % 2 === 1 ? SLOT_IN / 2 : 0);
      const cx = Math.min(barEnd - BOX_WIDTH_IN / 2, left + SLOT_IN * (index % perRow) + SLOT_IN / 2);
      placed.push({ text: boxText(product), side, cx, row });
    });
  }
  return placed;
}

/**
 * The starter drawing on a Sheet: a title, the network bar with its label,
 * one box per product and a line from each box to the bar. A job with no
 * Devices gets a few labeled boxes and a note that says what to do.
 */
function glueLastLine(sheet: Sheet, box: Shape): Sheet {
  const line = sheet.shapes.at(-1)!;
  if (line.geom.kind !== "line") return sheet;
  const aGlue = glueTo(box, line.geom.a);
  return aGlue ? { ...sheet, shapes: [...sheet.shapes.slice(0, -1), { ...line, geom: { ...line.geom, aGlue } }] } : sheet;
}

export function seedSystemDiagram(sheet: Sheet, host: SystemDiagramHost): Sheet {
  const view = viewportBoxInches(sheet);
  const found = diagramProducts(host);
  const products = found.length > 0 ? found : EMPTY_BOXES.map((item) => ({ ...item, count: 0 }));
  const barStart = 2.4;
  const barEnd = view.w - 2.4;
  const barY = Math.round(view.h * 0.5 * 100) / 100;
  let next = drawTextOn(sheet, { origin: { xIn: 1, yIn: 0.8 }, widthIn: 6, heightIn: 0.4, text: SYSTEM_DIAGRAM_TITLE.toUpperCase() });
  const plain = [next.shapes.at(-1)!.id];
  if (found.length === 0) {
    next = drawTextOn(next, { origin: { xIn: 1, yIn: 1.4 }, widthIn: 6, heightIn: 0.4, text: EMPTY_NOTE });
    plain.push(next.shapes.at(-1)!.id);
  }
  next = withTextBackground(next, plain, "none");
  next = drawLineOn(next, { a: { xIn: barStart, yIn: barY }, b: { xIn: barEnd, yIn: barY }, stroke: { weightIn: BAR_WEIGHT_IN } });
  for (const box of placeBoxes(products, barStart, barEnd)) {
    const height = Math.max(BOX_MIN_HEIGHT_IN, shapeTextHeightIn(box.text, BOX_WIDTH_IN, DIAGRAM_TEXT_PT, true));
    const reach = GAP_IN + box.row * ROW_STEP_IN;
    // A job with more products than rows fit stacks the last rows at the edge; he spreads them by hand.
    const want = box.side === "above" ? barY - reach - height : barY + reach;
    const top = Math.min(Math.max(want, 0.2), view.h - height - 0.2);
    const edge = box.side === "above" ? top + height : top;
    next = drawTextOn(next, { origin: { xIn: box.cx - BOX_WIDTH_IN / 2, yIn: top }, widthIn: BOX_WIDTH_IN, heightIn: height, text: box.text, sizePt: DIAGRAM_TEXT_PT });
    const drawnBox = next.shapes.at(-1)!;
    next = drawLineOn(next, { a: { xIn: box.cx, yIn: edge }, b: { xIn: box.cx, yIn: barY }, stroke: { weightIn: LINK_WEIGHT_IN } });
    // The link's box end is glued, so it follows the box when he drags it (line-glue.ts).
    next = glueLastLine(next, drawnBox);
  }
  // The label last, so its white box sits on top of the bar.
  const labelWidth = 1.6;
  const labelHeight = shapeTextHeightIn(NETWORK_LABEL, labelWidth, DIAGRAM_TEXT_PT, true);
  return drawTextOn(next, { origin: { xIn: barStart + 0.6, yIn: barY - labelHeight / 2 }, widthIn: labelWidth, heightIn: labelHeight, text: NETWORK_LABEL, sizePt: DIAGRAM_TEXT_PT });
}

type SectionLike = { readonly letter: string; readonly sheets: readonly Sheet[] };

/** The job with the starter drawing put on Sheet `sheetId` (a new, empty Sheet). */
export function withSystemDiagram<D extends SystemDiagramHost & { readonly sections: readonly SectionLike[] }>(document: D, sheetId: string): D {
  const sections = document.sections.map((section) =>
    section.sheets.some((sheet) => sheet.id === sheetId)
      ? { ...section, sheets: section.sheets.map((sheet) => (sheet.id === sheetId ? seedSystemDiagram(sheet, document) : sheet)) }
      : section,
  );
  return { ...document, sections } as D;
}
