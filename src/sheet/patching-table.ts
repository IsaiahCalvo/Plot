import type { PlotDocument, Sheet } from "../document/model.ts";
import {
  PATCHING_HEADERS,
  PATCHING_TITLE,
  isPatchingSheet,
  patchingLayoutFor,
  patchingBaselineIn,
  patchingRowHeights,
  patchingSheetIndex,
  linesOnPatchingSheet,
} from "../document/patching.ts";
import { BAND_FILL } from "../document/set-schedules/layout.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { autoRoomsFor, withAutoLocations } from "../document/auto-location.ts";
import { derivedRooms } from "./derived-rooms.ts";

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const COL_WEIGHTS = [1.15, 1.7, 0.95, 1.05, 0.9, 1.15, 0.7, 1.15, 1.15, 1.15, 1.25];

export function renderPatchingTableSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isPatchingSheet(input.sheet)) {
    return "";
  }
  const index = patchingSheetIndex(input.sheet.id) ?? 0;
  // The room each blank Location shows in the grid and prints (review 8): a
  // Zone, else the room read off the PDF plan; never the Sheet number.
  const rooms = autoRoomsFor(input.document, Object.fromEntries(derivedRooms()));
  const lines = linesOnPatchingSheet(withAutoLocations(input.document, rooms), index);
  const box = viewportBoxInches(input.sheet);
  const layout = patchingLayoutFor(input.sheet, lines.length, input.document.patchingTableStyle);
  const pad = layout.marginIn;
  const titleH = layout.headerIn;
  const x = pad;
  const y = pad + titleH;
  const width = box.w - pad * 2;
  const weightSum = COL_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
  const widths = COL_WEIGHTS.map((weight) => (weight / weightSum) * width);
  const fontIn = layout.typePt / 72;
  const { headerH, dataH } = patchingRowHeights(layout, lines.length, box.h);

  const headerCells = PATCHING_HEADERS.map((header, col) => {
    const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
    return `
      <rect x="${left}" y="${y}" width="${widths[col]}" height="${headerH}" fill="#e8eef4" stroke="#111" stroke-width="0.012"/>
      <text x="${left + layout.cellPaddingIn}" y="${patchingBaselineIn(y, headerH, layout.typePt)}" font-size="${fontIn}" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" fill="#111">${esc(header)}</text>`;
  }).join("");

  const body =
    lines.length === 0
      ? `
      <rect x="${x}" y="${y + headerH}" width="${width}" height="${dataH}" fill="#fff" stroke="#111" stroke-width="0.012"/>
      <text x="${x + layout.cellPaddingIn}" y="${patchingBaselineIn(y + headerH, dataH, layout.typePt)}" font-size="${fontIn}" font-family="Arial Narrow, Arial, sans-serif" fill="#444">No IP Devices</text>`
      : lines
          .map((line, lineIndex) => {
            const top = y + headerH + lineIndex * dataH;
            if (line.kind === "band") {
              // A closet heading across the whole table, as the set schedules band a group.
              return `
      <rect x="${x}" y="${top}" width="${width}" height="${dataH}" fill="${BAND_FILL}" stroke="#111" stroke-width="0.01"/>
      <text class="patching-band" x="${x + layout.cellPaddingIn}" y="${patchingBaselineIn(top, dataH, layout.typePt)}" font-size="${fontIn}" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" fill="#111">${esc(line.heading)}</text>`;
            }
            const row = line.row;
            const rowIndex = lines.slice(0, lineIndex).filter((item) => item.kind === "row").length;
            const fill = rowIndex % 2 === 0 ? "#fff" : "#f7f9fb";
            const values = [
              row.tag,
              row.description,
              row.location,
              row.switch,
              row.switchPort,
              row.patchPanelPort,
              row.vlan,
              row.ip,
              row.subnetMask,
              row.gateway,
              row.mac,
            ];
            return values
              .map((value, col) => {
                const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
                return `
      <rect x="${left}" y="${top}" width="${widths[col]}" height="${dataH}" fill="${fill}" stroke="#111" stroke-width="0.01"/>
      <text x="${left + layout.cellPaddingIn}" y="${patchingBaselineIn(top, dataH, layout.typePt)}" font-size="${fontIn}" font-family="Arial Narrow, Arial, sans-serif" fill="#111">${esc(value)}</text>`;
              })
              .join("");
          })
          .join("");

  return `
    <svg class="patching-sheet-table" letter-spacing="0" viewBox="0 0 ${box.w} ${box.h}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${PATCHING_TITLE}">
      <rect x="0" y="0" width="${box.w}" height="${box.h}" fill="#fff"/>
      <text x="${pad}" y="${pad + 0.3}" font-size="0.25" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#111">${esc(input.sheet.titleBlock.drawingTitle || PATCHING_TITLE)}</text>
      ${headerCells}
      ${body}
    </svg>`;
}
