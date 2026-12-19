import { bindWallBoxDrag } from "./wall-box-drag.ts";
import { bindPanelDoorDrag } from "./panel-door-drag.ts";
import { bindDetailPick } from "./detail-column-pick.ts";
import { PAGE_DRAWING_SCALE } from "../document/paper-tokens.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { detailColumnsOf, isDetailSheet, typicalSheetOf, typicalsOnDetailSheet } from "../document/detail-sheets.ts";
import { panelSheetColumn } from "../document/panel-sheets.ts";
import { detailColumns, detailItems, type DetailItem } from "../document/detail-layout.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";
import { vendorArtGeneration, vendorArtStatus } from "../document/typical-gen/symbols/products/vendor.ts";
import { artReady } from "../document/typical-gen/art.ts";
import { typicalWiring } from "../document/typical-gen-input.ts";
import type { Typical } from "../document/typicals.ts";
import type { DrawingHit } from "../document/typical-gen/geometry.ts";
import { isEnclosureScheduleSheet, isWallFieldSheet, wallColumnsOnSheet, wallSheetItems } from "../document/wall-fields/sheets.ts";
import { itemsSvg as scheduleItemsSvg, scheduleRowHitsSvg } from "./set-schedule-sheet-view.ts";
import { wallFieldSlots } from "../document/wall-fields/layout.ts";
import type { WallColumn } from "../document/wall-fields/columns.ts";
import { gearBoxes } from "../document/where-shown.ts";
import { placeCellHits } from "./schedule-drawn.ts";
import { tableData } from "../document/tables/index.ts";

/**
 * A detail Sheet on the desk: the same items the Issue prints
 * (detail-layout.ts), as one SVG in Viewport inches. The Typicals panel is
 * where they are edited; a double-click on a column opens its Typical there.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const r = (value: number): string => String(Math.round(value * 1000) / 1000);

function itemSvg(item: DetailItem): string {
  switch (item.kind) {
    case "rule":
      return `<line class="ds-rule" x1="${r(item.x1)}" y1="${r(item.y1)}" x2="${r(item.x2)}" y2="${r(item.y2)}"/>`;
    case "box":
      return `<rect class="ds-box${item.dashed ? " is-dashed" : ""}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}"/>`;
    case "image":
      return `<image data-typical-picture="${esc(item.typicalId)}" x="${r(item.x)}" y="${r(item.y)}" width="${r(item.w)}" height="${r(item.h)}" preserveAspectRatio="xMidYMin meet" href="data:${item.image.mimeType};base64,${item.image.bytesBase64}"/>`;
    case "generated":
      ensurePaperFontsOnScreen();
      return generatedColumnSvg(item);
    case "schedule":
      return scheduleItemsSvg(item.items);
    case "text":
      return `<text class="ds-text${item.bold ? " is-bold" : ""}" x="${r(item.x)}" y="${r(item.y)}" font-size="${r(item.sizePt / 72)}" text-anchor="${item.anchor}">${esc(item.text)}</text>`;
  }
}

/**
 * One line on the desk (never on the Issue) when a Typical here names a
 * maker's face that is not loaded: it says why the faces are plain.
 */
function vendorArtNote(typicals: readonly Typical[], w: number, h: number): string {
  const why = vendorArtStatus().why;
  if (!why) return "";
  const wants = typicals.some((t) => typicalWiring(t)?.parts.some((p) => p.art?.startsWith("vendor:")));
  if (!wants) return "";
  const size = 0.1;
  const width = Math.min(w - 0.2, why.length * size * 0.5);
  return `<g class="ds-art-note" data-vendor-art-note="">
      <rect x="0.08" y="${r(h - 0.2)}" width="${r(width + 0.12)}" height="${r(size * 1.8)}" fill="#fff8e1" stroke="#c9a227" stroke-width="0.01"/>
      <text x="0.14" y="${r(h - 0.2 + size * 1.25)}" font-size="${size}" font-family="Arial, sans-serif" fill="#5c4a00">${esc(why)}</text>
    </g>`;
}

/** The Devices a spot shows, as one word list: each page outlines the picked Device with `[data-shows~="<id>"]` (Show on, slice 3). */
export function showsAttr(ids: readonly string[]): string {
  return ids.length > 0 ? ` data-shows="${esc(ids.join(" "))}"` : "";
}

/** A panel page's boards and door rows: a double-click on one opens that Device (desk.ts). */
/** Hits are in the panel drawing's 11x17 inches; `k` places them on the canvas (PAGE_DRAWING_SCALE). */
/** A whole schedule table drawn on a page ("table:<kind>"): a double-click opens that table. */
function tableHit(hit: DrawingHit, k: number): string {
  const kind = hit.ref.slice("table:".length);
  return `<rect class="ds-hit" stroke-width="0" data-open-row="#table" data-row-schedule="${esc(kind)}" x="${r(hit.x * k)}" y="${r(hit.y * k)}" width="${r(hit.w * k)}" height="${r(hit.h * k)}"><title>${esc(`${hit.label}: double-click to open it in the table`)}</title></rect>`;
}

/**
 * A spot per row of a table the page draws, where the row has none of its own (a door row has its door's):
 * a double-click types in the cell under it or says where its words come from (schedule-inline.ts), a click
 * picks the row's panel, as a schedule Page's row picks its Devices.
 */
function cellRowHits(document: PlotDocument, hits: readonly DrawingHit[], x: number, y: number, k: number): string {
  return placeCellHits(document, hits, x, y, k)
    .filter((row) => row.hit.cells.spot)
    .map((row) => {
      const device = row.deviceIds[0];
      const kind = row.kind;
      const attrs = !kind ? "" : device && row.n > 0 ? ` data-open-row="${esc(device)}" data-row-schedule="${kind}" data-row-n="${row.n}"${showsAttr(row.deviceIds)}` : ` data-open-row="#table" data-row-schedule="${kind}"`;
      const types = kind ? tableData(document, kind).columns.some((column) => column.edit) : false;
      const tip = types ? "double-click a cell to change it" : "double-click a cell to see where it comes from";
      return `<rect class="ds-hit" stroke-width="0"${attrs} x="${r(row.x)}" y="${r(row.y)}" width="${r(row.w)}" height="${r(row.h)}"><title>${esc(`${row.hit.label}: ${tip}`)}</title></rect>`;
    })
    .join("");
}

function panelHits(hits: readonly DrawingHit[], k = 1): string {
  return hits
    .map((hit) => {
      if (hit.ref.startsWith("table:")) return tableHit(hit, k);
      const id = hit.ref.startsWith("device:") ? hit.ref.slice("device:".length) : "";
      if (!id) return "";
      const kind = hit.label.startsWith("Board ") ? "board" : "door";
      // A board names its position, so a door dragged onto it knows where it lands (panel-door-drag.ts).
      const board = kind === "board" ? ` data-board="${esc(/^Board (\S+) on /.exec(hit.label)?.[1] ?? "")}"` : "";
      return `<rect class="ds-hit" stroke-width="0" data-open-device="${esc(id)}" data-hit-kind="${kind}"${board}${showsAttr(hit.shows ?? [id])} x="${r(hit.x * k)}" y="${r(hit.y * k)}" width="${r(hit.w * k)}" height="${r(hit.h * k)}"><title>${esc(`${hit.label}: double-click to open it`)}</title></rect>`;
    })
    .join("");
}

/**
 * A detail Sheet while the drawing art loads, never cached. As Survey shows a
 * page it has not drawn yet (skeleton.css .sk-paper-sweep): the paper keeps
 * its size under a faint still tint, with one quiet grey line in the middle.
 */
function artLoadingSvg(sheet: Sheet): string {
  const box = viewportBoxInches(sheet);
  return `<svg class="detail-sheet" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" data-art-loading="">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      <rect x="0" y="0" width="${r(box.w)}" height="${r(box.h)}" fill="rgb(20 24 32 / 0.04)"/>
      <text x="${r(box.w / 2)}" y="${r(box.h / 2)}" text-anchor="middle" font-size="0.3" font-family="Arial, sans-serif" fill="#666666">Loading the drawings…</text>
    </svg>`;
}

/** Cached per Sheet object and Typicals list: a picture is a large string to rebuild on every paint. */
const cache = new WeakMap<Sheet, { key: unknown[]; svg: string }>();

export function renderDetailSheetSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isDetailSheet(input.sheet)) return "";
  // The test site loads the drawing art after its first screen (typical-gen/art.ts); the app paints again when it lands.
  if (!artReady()) return artLoadingSvg(input.sheet);
  const key = [input.document.typicals, input.document.devices, input.document.cableTypes, input.document.sections, vendorArtGeneration(), input.document.closets, input.document.closetFloorRules, input.document.riser, input.document.stencil, input.document.equipment, input.document.overrides, input.document.wallPhotos];
  const hit = cache.get(input.sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.svg;
  const box = viewportBoxInches(input.sheet);
  if (isWallFieldSheet(input.sheet)) {
    const svg = wallSheetSvg(input.document, input.sheet, box);
    cache.set(input.sheet, { key, svg });
    return svg;
  }
  const panel = panelSheetColumn(input.document, input.sheet, (id) => typicalSheetOf(input.document, id));
  if (panel) {
    bindPanelDoorDrag();
    ensurePaperFontsOnScreen();
    const svg = `<svg class="detail-sheet is-panel" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${generatedColumnSvg({ x: 0, y: 0, scale: PAGE_DRAWING_SCALE, column: panel, typicalId: "" })}
      ${panelHits(panel.drawing.hits ?? [], PAGE_DRAWING_SCALE)}
      ${cellRowHits(input.document, panel.drawing.hits ?? [], 0, 0, PAGE_DRAWING_SCALE)}
    </svg>`;
    cache.set(input.sheet, { key, svg });
    return svg;
  }
  const typicals = typicalsOnDetailSheet(input.document, input.sheet);
  const layoutInput = { typicals, cableTypes: input.document.cableTypes, heights: input.document.mountingHeights, columns: detailColumnsOf(input.document, input.sheet), w: box.w, h: box.h };
  const items = detailItems(layoutInput);
  const edges = detailColumns(layoutInput).edges;
  // A transparent hit per column, so a click picks that Typical's detail and a double-click opens it.
  bindDetailPick();
  const hits = typicals.map((typical, index) => ({ typical, edge: edges[index] })).filter((hit) => hit.edge).map(({ typical, edge }) => `<rect class="ds-hit" stroke-width="0" data-open-typical="${esc(typical.id)}" x="${r(edge![0])}" y="0" width="${r(edge![1] - edge![0])}" height="${r(box.h)}"><title>${esc(`Open ${typical.family}${typical.number} in Typicals`)}</title></rect>`).join("");
  const svg = `<svg class="detail-sheet" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(input.sheet.titleBlock.drawingTitle || input.sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(itemSvg).join("")}
      ${hits}
      ${vendorArtNote(typicals, box.w, box.h)}
    </svg>`;
  cache.set(input.sheet, { key, svg });
  return svg;
}

/**
 * A spot over each box a wall layout or rack draws, with the Devices it
 * shows: a click picks the box's own Device, and a picked Device outlines
 * every box it lands on. Over the column's hit, which a double-click still
 * reaches (the box carries no `data-open-*`).
 */
function wallBoxHits(document: PlotDocument, columns: readonly WallColumn[], items: readonly DetailItem[]): string {
  const boxes = gearBoxes(document);
  return columns.map((column) => {
    const item = items.find((one) => one.kind === "generated" && one.typicalId === column.id);
    if (!item || item.kind !== "generated") return "";
    const byKey = new Map((boxes.get(column.closetKey) ?? []).map((box) => [box.item.key, box]));
    const { box, drawing } = column.column;
    return drawing.prims.map((prim) => {
      const found = prim.t === "rect" && prim.tag ? /^(gear|item):(.+)$/.exec(prim.tag) : null;
      const key = found?.[2];
      // A box on the plywood drags (wall-box-drag.ts); rack gear sits by rack unit.
      const moves = found?.[1] === "gear" ? " data-wall-move" : "";
      const gear = key ? byKey.get(key) : undefined;
      if (!gear || prim.t !== "rect") return "";
      const x = item.x + (prim.x - box.x) * item.scale;
      const y = item.y + (prim.y - box.y) * item.scale;
      const own = gear.item.deviceId ? ` data-pick-device="${esc(gear.item.deviceId)}"` : "";
      const name = gear.item.tag ? `${gear.item.tag}, ${gear.item.label}` : gear.item.label;
      return `<rect class="ds-hit ds-box-hit" stroke-width="0" data-wall-box="${esc(`${column.closetKey}/${gear.item.key}`)}"${own}${moves}${showsAttr(gear.shows)} x="${r(x)}" y="${r(y)}" width="${r(prim.w * item.scale)}" height="${r(prim.h * item.scale)}"><title>${esc(moves ? `${name}. Drag to move it on the plywood.` : name)}</title></rect>`;
    }).join("");
  }).join("");
}

/** A G Sheet: its closets' columns, and a hit per column so a click opens that closet's settings. */
function wallSheetSvg(document: PlotDocument, sheet: Sheet, box: { w: number; h: number }): string {
  bindWallBoxDrag();
  const columns = isEnclosureScheduleSheet(document, sheet) ? [] : wallColumnsOnSheet(document, sheet);
  const items = wallSheetItems(document, sheet, box.w, box.h);
  const { slots } = wallFieldSlots(columns, box.w, box.h);
  // Each table's own hit (a double-click on its title opens it), then a spot per row over it.
  const drawn = items.flatMap((item) => (item.kind === "generated" ? [item] : []));
  const tableHits = drawn.flatMap((item) => (item.column.drawing.hits ?? []).filter((hit) => hit.ref.startsWith("table:")).map((hit) => tableHit(hit, item.scale))).join("")
    + drawn.map((item) => cellRowHits(document, item.column.drawing.hits ?? [], item.x, item.y, item.scale)).join("");
  // The short schedules under the Enclosure Schedule: a hit per row, as on a schedule Sheet.
  const rowHits = items.some((item) => item.kind === "schedule") ? scheduleRowHitsSvg(document, sheet) : "";
  const hits = tableHits + rowHits + columns.map((c, index) => `<rect class="ds-hit" stroke-width="0" data-open-closet="${esc(c.closetKey)}" x="${r(slots[index]!.x)}" y="0" width="${r(slots[index]!.w)}" height="${r(box.h)}"><title>${esc(`${c.title}: double-click for closet settings`)}</title></rect>`).join("");
  return `<svg class="detail-sheet wall-field-sheet" viewBox="0 0 ${r(box.w)} ${r(box.h)}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${esc(sheet.titleBlock.drawingTitle || sheet.name)}">
      <rect class="ds-paper" x="0" y="0" width="${r(box.w)}" height="${r(box.h)}"/>
      ${items.map(itemSvg).join("")}
      ${hits}
      ${wallBoxHits(document, columns, items)}
    </svg>`;
}
