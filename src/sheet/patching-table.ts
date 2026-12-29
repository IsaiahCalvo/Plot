import type { PlotDocument, Sheet } from "../document/model.ts";
import {

  PATCHING_TITLE,
  isPatchingSheet,
  patchingLayoutFor,
  patchingBaselineIn,
  patchingRowHeights,
  patchingPageIndex,
  linesOnPatchingSheet,
} from "../document/patching.ts";
import { BAND_FILL } from "../document/set-schedules/layout.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { autoRoomsFor, withAutoLocations } from "../document/auto-location.ts";
import { derivedRooms } from "./derived-rooms.ts";
import { PATCHING_FILL_IN_PT, patchingCellText, patchingFillInNote, patchingPrintCell, patchingPrintedColumns } from "../document/patching-print.ts";

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}


export function renderPatchingTableSvg(input: { document: PlotDocument; sheet: Sheet }): string {
  if (!isPatchingSheet(input.sheet)) {
    return "";
  }
  const index = patchingPageIndex(input.sheet);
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
  // The columns the job prints, in its order, as Issue draws them (print.ts).
  const printed = patchingPrintedColumns(input.document);
  const weightSum = printed.reduce((sum, column) => sum + column.weight, 0);
  const widths = printed.map((column) => (column.weight / weightSum) * width);
  const fontIn = layout.typePt / 72;
  const { headerH, dataH } = patchingRowHeights(layout, lines.length, box.h);
  // A long cell wraps inside its box, as Issue prints it (bughunt 38). Arial squeezed to 82 %, as the PDF
  // sets Arial Narrow and the set schedules draw it, so a cell wraps on screen where it wraps on paper.
  const cellText = (value: string, left: number, top: number, w: number): string => {
    const cell = patchingCellText(value, { top, w, h: dataH }, layout.typePt, layout.cellPaddingIn);
    return cell.lines.map((line) => `
      <text x="0" y="0" transform="translate(${left + layout.cellPaddingIn} ${line.yIn}) scale(0.82 1)" font-size="${cell.sizePt / 72}" font-family="Arial, Helvetica, sans-serif" fill="#111">${esc(line.text)}</text>`).join("");
  };

  // What the blank columns are for, as Issue prints it (print.ts): right-set on the title's line, Arial squeezed to 82 %.
  const fillIn = patchingFillInNote(lines.flatMap((line) => (line.kind === "row" ? [line.row] : [])), printed, input.document);
  const fillInSize = PATCHING_FILL_IN_PT / 72;
  const fillInSvg = fillIn
    ? `
      <text data-patching-fill-in x="0" y="0" transform="translate(${x + width} ${pad + 0.3}) scale(0.82 1)" text-anchor="end" font-size="${fillInSize}" font-family="Arial, Helvetica, sans-serif" fill="#111">${esc(fillIn)}</text>`
    : "";

  const headerCells = printed.map((column) => column.header).map((header, col) => {
    const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
    return `
      <rect x="${left}" y="${y}" width="${widths[col]}" height="${headerH}" fill="#e8eef4" stroke="#111" stroke-width="0.012"/>
      <text x="0" y="0" transform="translate(${left + (widths[col] ?? 0) / 2} ${patchingBaselineIn(y, headerH, layout.typePt)}) scale(0.82 1)" text-anchor="middle" font-size="${fontIn}" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#111">${esc(header)}</text>`;
  }).join("");

  const body =
    lines.length === 0
      ? `
      <rect x="${x}" y="${y + headerH}" width="${width}" height="${dataH}" fill="#fff" stroke="#111" stroke-width="0.012"/>
      <text x="0" y="0" transform="translate(${x + layout.cellPaddingIn} ${patchingBaselineIn(y + headerH, dataH, layout.typePt)}) scale(0.82 1)" font-size="${fontIn}" font-family="Arial, Helvetica, sans-serif" fill="#444">No IP Blocks</text>`
      : lines
          .map((line, lineIndex) => {
            const top = y + headerH + lineIndex * dataH;
            if (line.kind === "band") {
              // A closet heading across the whole table, as the set schedules band a group.
              return `
      <rect x="${x}" y="${top}" width="${width}" height="${dataH}" fill="${BAND_FILL}" stroke="#111" stroke-width="0.01"/>
      <text class="patching-band" x="${x + layout.cellPaddingIn}" y="${patchingBaselineIn(top, dataH, layout.typePt)}" font-size="${fontIn}" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#111">${esc(line.heading)}</text>`;
            }
            const row = line.row;
            const rowIndex = lines.slice(0, lineIndex).filter((item) => item.kind === "row").length;
            const fill = rowIndex % 2 === 0 ? "#fff" : "#f7f9fb";
            const values = printed.map((column) => patchingPrintCell(row, column.key, input.document));
            return values
              .map((value, col) => {
                const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
                return `
      <rect x="${left}" y="${top}" width="${widths[col]}" height="${dataH}" fill="${fill}" stroke="#111" stroke-width="0.01"/>${cellText(value, left, top, widths[col] ?? 0)}`;
              })
              .join("");
          })
          .join("");

  // A hit per row, as the other printed tables have: a double-click opens the grid with that row picked (page-go.ts).
  // Under them, the whole table with its title and heads: a double-click there opens the grid too (test site walk, 2026-11-10).
  const tableHit = `<rect class="ds-hit" stroke-width="0" data-open-row="#table" data-row-schedule="patching" x="${x}" y="${pad}" width="${width}" height="${y + headerH + lines.length * dataH - pad}"><title>${esc(`${PATCHING_TITLE}: double-click to open the table`)}</title></rect>`;
  const hits = tableHit + lines
    .map((line, lineIndex) => (line.kind === "row" ? `<rect class="ds-hit" stroke-width="0" data-open-row="${esc(line.row.deviceId)}" data-row-schedule="patching" data-shows="${esc(line.row.deviceId)}" x="${x}" y="${y + headerH + lineIndex * dataH}" width="${width}" height="${dataH}"><title>${esc(`${line.row.tag}: double-click to open it in the table`)}</title></rect>` : ""))
    .join("");

  return `
    <svg class="patching-sheet-table" letter-spacing="0" viewBox="0 0 ${box.w} ${box.h}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${PATCHING_TITLE}">
      <rect x="0" y="0" width="${box.w}" height="${box.h}" fill="#fff"/>
      <text x="${pad}" y="${pad + 0.3}" font-size="0.25" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#111">${esc(input.sheet.titleBlock.drawingTitle || PATCHING_TITLE)}</text>${fillInSvg}
      ${headerCells}
      ${body}
      ${hits}
    </svg>`;
}
