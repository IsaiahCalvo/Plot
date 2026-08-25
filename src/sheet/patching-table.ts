import type { PlotDocument, Sheet } from "../document/model.ts";
import {
  PATCHING_HEADERS,
  PATCHING_TITLE,
  isPatchingSheet,
  patchingLayoutFor,
  patchingSheetIndex,
  rowsOnPatchingSheet,
} from "../document/patching.ts";
import { viewportBoxInches } from "../document/sheet.ts";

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
  const rows = rowsOnPatchingSheet(input.document, index);
  const box = viewportBoxInches(input.sheet);
  const layout = patchingLayoutFor(input.sheet, rows.length, input.document.patchingTableStyle);
  const pad = layout.marginIn;
  const titleH = layout.headerIn;
  const x = pad;
  const y = pad + titleH;
  const width = box.w - pad * 2;
  const weightSum = COL_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
  const widths = COL_WEIGHTS.map((weight) => (weight / weightSum) * width);
  const fontIn = layout.typePt / 72;
  const headerH = Math.min(layout.rowHeightIn, 0.42);
  const footerReserve = layout.footerIn;
  const dataH =
    rows.length === 0
      ? layout.rowHeightIn
      : (box.h - pad * 2 - titleH - headerH - footerReserve) / Math.max(1, rows.length);

  const headerCells = PATCHING_HEADERS.map((header, col) => {
    const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
    return `
      <rect x="${left}" y="${y}" width="${widths[col]}" height="${headerH}" fill="#e8eef4" stroke="#111" stroke-width="0.012"/>
      <text x="${left + layout.cellPaddingIn}" y="${y + headerH * 0.68}" font-size="${fontIn}" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" fill="#111">${esc(header)}</text>`;
  }).join("");

  const body =
    rows.length === 0
      ? `
      <rect x="${x}" y="${y + headerH}" width="${width}" height="${dataH}" fill="#fff" stroke="#111" stroke-width="0.012"/>
      <text x="${x + layout.cellPaddingIn}" y="${y + headerH + dataH * 0.55}" font-size="${fontIn}" font-family="Arial Narrow, Arial, sans-serif" fill="#444">No IP Devices</text>`
      : rows
          .map((row, rowIndex) => {
            const top = y + headerH + rowIndex * dataH;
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
      <text x="${left + layout.cellPaddingIn}" y="${top + Math.min(dataH * 0.62, fontIn + 0.12)}" font-size="${fontIn}" font-family="Arial Narrow, Arial, sans-serif" fill="#111">${esc(value)}</text>`;
              })
              .join("");
          })
          .join("");

  return `
    <svg class="patching-sheet-table" viewBox="0 0 ${box.w} ${box.h}" width="100%" height="100%" preserveAspectRatio="none" aria-label="${PATCHING_TITLE}">
      <rect x="0" y="0" width="${box.w}" height="${box.h}" fill="#fff"/>
      <text x="${pad}" y="${pad + 0.32}" font-size="0.28" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" fill="#16324f">${esc(input.sheet.titleBlock.drawingTitle || PATCHING_TITLE)}</text>
      ${headerCells}
      ${body}
      <text x="${pad}" y="${box.h - pad - layout.footerIn + 0.2}" font-size="${Math.max(fontIn * 0.9, 0.1)}" font-family="Arial Narrow, Arial, sans-serif" fill="#5a6570">${rows.length} IP Device${rows.length === 1 ? "" : "s"} · ${layout.typePt.toFixed(1)} pt Arial Narrow</text>
    </svg>`;
}
