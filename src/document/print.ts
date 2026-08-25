import { decodeUnderlayBytes } from "./underlay.ts";
import {
  drawingScaleLabel,
  drawingSizeLabel,
  formatSheetInSet,
  viewportBoxInches,
  authoredSheets,
  type Sheet,
} from "./sheet.ts";
import { isLayerHidden } from "./layers.ts";
import { findBlock, placedDevicesOnSheet, type Device, type Stencil } from "./device.ts";
import { NOTES_HEADING } from "./notes.ts";
import {
  DEFAULT_PATCHING_TABLE_STYLE,
  PATCHING_HEADERS,
  PATCHING_TITLE,
  isPatchingSheet,
  patchingLayoutFor,
  patchingSheetIndex,
  rowsOnPatchingSheet,
  type PatchingTableStyle,
} from "./patching.ts";
import {
  COMPANY_FIELDS,
  METADATA_FIELDS,
  REVISION_COLUMNS,
  TITLE_FIELDS,
  TITLE_STRIP_BOXES,
} from "../sheet/title-block-layout.ts";
import {
  ARCH_D_HEIGHT_IN,
  ARCH_D_WIDTH_IN,
  imageFromBytes,
  inspectIssuePdf,
  PdfPageBuilder,
  writeArchDPdf,
} from "./pdf-write.ts";
import { validatePlotName } from "./names.ts";

export type PrintScope =
  | { readonly kind: "all" }
  | { readonly kind: "range"; readonly from: number; readonly to: number };

export type PrintDocument = {
  readonly project: { readonly name: string };
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly patchingTableStyle: PatchingTableStyle;
};

export class IssueError extends Error {
  readonly name = "IssueError";
}

const COL_WEIGHTS = [1.15, 1.7, 0.95, 1.05, 0.9, 1.15, 0.7, 1.15, 1.15, 1.15, 1.25];

export function issuedSheets(document: PrintDocument): Sheet[] {
  return authoredSheets(document);
}

export function parsePrintScope(input: PrintScope | undefined, total: number): PrintScope {
  if (!input || input.kind === "all") {
    return { kind: "all" };
  }
  const from = input.from;
  const to = input.to;
  if (!Number.isInteger(from) || !Number.isInteger(to)) {
    throw new IssueError("Page range must be whole page numbers");
  }
  if (from < 1 || to < 1) {
    throw new IssueError("Page range starts at 1");
  }
  if (from > to) {
    throw new IssueError("Page range must run in issued-set order");
  }
  if (total === 0) {
    throw new IssueError("This Project has no Sheets to Issue");
  }
  if (from > total || to > total) {
    throw new IssueError("That page range is past the last Sheet");
  }
  return { kind: "range", from, to };
}

export function sheetsForIssue(document: PrintDocument, scope?: PrintScope): Sheet[] {
  const sheets = issuedSheets(document);
  const parsed = parsePrintScope(scope, sheets.length);
  if (sheets.length === 0) {
    throw new IssueError("This Project has no Sheets to Issue");
  }
  if (parsed.kind === "all") {
    return sheets;
  }
  return sheets.slice(parsed.from - 1, parsed.to);
}

export function issueFileName(projectName: string): string {
  return `${validatePlotName(projectName, "File name")}.pdf`;
}

function clip(value: string, max: number): string {
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, Math.max(0, max - 1))}…`;
}

function metadataValue(sheet: Sheet, document: PrintDocument, key: (typeof METADATA_FIELDS)[number]["key"]): string {
  switch (key) {
    case "systemsDescription":
      return sheet.titleBlock.systemsDescription;
    case "sheetInSet":
      return formatSheetInSet(document, sheet.id);
    case "drawingSize":
      return drawingSizeLabel(sheet);
    case "drawingNumber":
      return sheet.id;
    case "drawingScale":
      return drawingScaleLabel(sheet);
  }
}

function drawTitleBlock(page: PdfPageBuilder, document: PrintDocument, sheet: Sheet): void {
  const tb = sheet.titleBlock;
  page.fillRgb("#fbfaf7").rectIn(0, 0, ARCH_D_WIDTH_IN, ARCH_D_HEIGHT_IN, "f");
  page.strokeRgb("#111").lineWidthIn(0.02);
  const view = viewportBoxInches(sheet);
  page.fillRgb("#fff").rectIn(view.x, view.y, view.w, view.h, "b");

  for (const box of Object.values(TITLE_STRIP_BOXES)) {
    page.fillRgb("#fff").strokeRgb("#111").stripRect(box.x, box.y, box.w, box.h, "b");
  }

  const meta = TITLE_STRIP_BOXES.metadata;
  METADATA_FIELDS.forEach((field, index) => {
    const y = meta.y + 0.16 + index * 0.52;
    page.stripText({ sxIn: meta.x + 0.1, syIn: y, text: field.label, sizePt: 8, color: "#444444" });
    page.stripText({
      sxIn: meta.x + 0.1,
      syIn: y + 0.26,
      text: clip(metadataValue(sheet, document, field.key), 42),
      sizePt: 14,
      font: "F2",
      color: "#111111",
    });
  });

  const titles = TITLE_STRIP_BOXES.titles;
  TITLE_FIELDS.forEach((field, index) => {
    const y = titles.y + 0.18 + index * 0.64;
    page.stripText({ sxIn: titles.x + 0.1, syIn: y, text: field.label, sizePt: 8, color: "#444444" });
    page.stripText({
      sxIn: titles.x + 0.1,
      syIn: y + 0.3,
      text: clip(tb[field.key], 48),
      sizePt: field.key === "drawingTitle" || field.key === "projectName" ? 17 : 13,
      font: "F2",
      color: "#111111",
    });
  });

  const rev = TITLE_STRIP_BOXES.revision;
  page.stripText({ sxIn: rev.x + 0.1, syIn: rev.y + 0.22, text: "REVISION", sizePt: 8, color: "#444444" });
  if (tb.forRecord) {
    page.stripText({
      sxIn: rev.x + rev.w - 1.55,
      syIn: rev.y + 0.22,
      text: "FOR RECORD",
      sizePt: 11,
      font: "F2",
      color: "#b11b1b",
    });
  }
  let colX = rev.x + 0.12;
  const headerY = rev.y + 0.55;
  for (const col of REVISION_COLUMNS) {
    page.stripText({ sxIn: colX + 0.02, syIn: headerY, text: col.label, sizePt: 8, color: "#444444" });
    colX += col.width;
  }
  tb.revisions.slice(0, 5).forEach((row, rowIndex) => {
    const y = headerY + 0.28 + rowIndex * 0.36;
    let x = rev.x + 0.12;
    const values = [row.number, row.date, row.description, row.by];
    REVISION_COLUMNS.forEach((col, colIndex) => {
      page.stripText({
        sxIn: x + 0.02,
        syIn: y,
        text: clip(values[colIndex] ?? "", col.key === "description" ? 36 : 10),
        sizePt: 10,
        color: "#111111",
      });
      x += col.width;
    });
  });

  const company = TITLE_STRIP_BOXES.company;
  page.stripText({
    sxIn: company.x + 0.14,
    syIn: company.y + 0.42,
    text: "EDC",
    sizePt: 26,
    font: "F2",
    color: "#16324f",
  });
  page.stripText({
    sxIn: company.x + 1.05,
    syIn: company.y + 0.4,
    text: "Eastern DataComm",
    sizePt: 11,
    font: "F2",
    color: "#16324f",
  });
  COMPANY_FIELDS.forEach((field, index) => {
    const y = company.y + 0.72 + index * 0.42;
    page.stripText({ sxIn: company.x + 0.12, syIn: y, text: field.label, sizePt: 8, color: "#444444" });
    page.stripText({
      sxIn: company.x + 0.12,
      syIn: y + 0.2,
      text: clip(tb[field.key], field.key === "legalLine" ? 90 : 42),
      sizePt: field.key === "legalLine" ? 7 : 9,
      color: "#111111",
    });
  });
}

function drawUnderlay(page: PdfPageBuilder, sheet: Sheet): void {
  const underlay = sheet.viewport.underlay;
  if (!underlay || isLayerHidden(sheet.layerStates, underlay.layerId)) {
    page.textIn({
      xIn: viewportBoxInches(sheet).x + 0.35,
      yIn: viewportBoxInches(sheet).y + 0.55,
      text: "Viewport",
      sizePt: 16,
      color: "#8a8f96",
    });
    return;
  }
  const place = underlay.placement;
  const view = viewportBoxInches(sheet);
  const xIn = view.x + place.xIn;
  const yIn = view.y + place.yIn;
  if (underlay.source.kind === "image") {
    try {
      const raw = decodeUnderlayBytes(underlay.source.bytesBase64);
      const image = imageFromBytes({ mimeType: underlay.source.mimeType, bytes: raw });
      if (image) {
        page.imageIn({
          xIn,
          yIn,
          wIn: place.widthIn,
          hIn: place.heightIn,
          widthPx: image.width,
          heightPx: image.height,
          bytes: image.bytes,
          filter: image.filter,
        });
        return;
      }
    } catch {
      // Fall through to the labeled Underlay box.
    }
  }
  page.fillRgb("#dbe6f0").strokeRgb("#1f4e79").lineWidthIn(0.02).rectIn(xIn, yIn, place.widthIn, place.heightIn, "b");
  page.textIn({
    xIn: xIn + 0.12,
    yIn: yIn + 0.32,
    text: "Underlay",
    sizePt: 14,
    font: "F2",
    color: "#16324f",
  });
  page.textIn({
    xIn: xIn + 0.12,
    yIn: yIn + 0.58,
    text: clip(underlay.source.fileName, 48),
    sizePt: 11,
    color: "#16324f",
  });
}

function drawDevices(page: PdfPageBuilder, document: PrintDocument, sheet: Sheet): void {
  const view = viewportBoxInches(sheet);
  for (const device of placedDevicesOnSheet(document.devices, sheet.id)) {
    if (isLayerHidden(sheet.layerStates, device.layerId)) {
      continue;
    }
    const placement = device.placement as Extract<Device["placement"], { kind: "placed" }>;
    const x = view.x + placement.xIn;
    const y = view.y + placement.yIn;
    const w = placement.widthIn;
    const h = placement.heightIn;
    page.fillRgb("#f4f7fb").strokeRgb("#1f4e79").lineWidthIn(0.02).circleIn(x, y, Math.min(w, h) / 2, "b");
    const block = findBlock(document.stencil, device.blockId);
    page.textIn({
      xIn: x + w / 2 + 0.05,
      yIn: y + 0.06,
      text: device.name,
      sizePt: 11,
      font: "F2",
      color: "#16324f",
    });
    if (block) {
      page.textIn({
        xIn: x - w / 2,
        yIn: y + h / 2 + 0.16,
        text: block.figure,
        sizePt: 7,
        color: "#1f4e79",
      });
    }
  }
}

function drawNotes(page: PdfPageBuilder, sheet: Sheet): void {
  const frame = sheet.notes;
  if (!frame || isLayerHidden(sheet.layerStates, frame.layerId)) {
    return;
  }
  page.fillRgb("#fffef6").strokeRgb("#111").lineWidthIn(0.015).rectIn(frame.xIn, frame.yIn, frame.widthIn, frame.heightIn, "b");
  page.textIn({
    xIn: frame.xIn + 0.12,
    yIn: frame.yIn + 0.28,
    text: NOTES_HEADING,
    sizePt: 12,
    font: "F2",
    color: "#111111",
  });
  frame.notes.forEach((note, index) => {
    page.textIn({
      xIn: frame.xIn + 0.12,
      yIn: frame.yIn + 0.52 + index * 0.28,
      text: `${note.number}. ${clip(note.text, 64)}`,
      sizePt: 10,
      color: "#111111",
    });
  });
}

function drawMarkers(page: PdfPageBuilder, sheet: Sheet): void {
  const view = viewportBoxInches(sheet);
  for (const marker of sheet.markers) {
    if (isLayerHidden(sheet.layerStates, marker.layerId)) {
      continue;
    }
    const note = sheet.notes?.notes.find((item) => item.id === marker.noteId);
    const x = view.x + marker.xIn;
    const y = view.y + marker.yIn;
    page.fillRgb("#f4e3c3").strokeRgb("#8b1e1e").lineWidthIn(0.02);
    page.lineIn(x, y - 0.16, x + 0.14, y + 0.12);
    page.lineIn(x + 0.14, y + 0.12, x - 0.14, y + 0.12);
    page.lineIn(x - 0.14, y + 0.12, x, y - 0.16);
    page.textIn({
      xIn: x - 0.05,
      yIn: y + 0.28,
      text: String(note?.number ?? ""),
      sizePt: 9,
      font: "F2",
      color: "#8b1e1e",
    });
  }
}

function drawPatchingTable(page: PdfPageBuilder, document: PrintDocument, sheet: Sheet, style: PatchingTableStyle): void {
  const index = patchingSheetIndex(sheet.id) ?? 0;
  const rows = rowsOnPatchingSheet(document, index);
  const box = viewportBoxInches(sheet);
  const layout = patchingLayoutFor(sheet, rows.length, style);
  const pad = layout.marginIn;
  const titleH = layout.headerIn;
  const x = box.x + pad;
  const y = box.y + pad + titleH;
  const width = box.w - pad * 2;
  const weightSum = COL_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
  const widths = COL_WEIGHTS.map((weight) => (weight / weightSum) * width);
  const headerH = Math.min(layout.rowHeightIn, 0.42);
  const footerTop = box.y + box.h - pad - layout.footerIn;
  const dataH =
    rows.length === 0
      ? layout.rowHeightIn
      : Math.min(layout.rowHeightIn, Math.max(0.2, (footerTop - (y + headerH)) / rows.length));

  page.fillRgb("#fff").rectIn(box.x, box.y, box.w, box.h, "f");
  page.textIn({
    xIn: x,
    yIn: box.y + pad + 0.32,
    text: sheet.titleBlock.drawingTitle || PATCHING_TITLE,
    sizePt: 20,
    font: "F2",
    color: "#16324f",
  });

  PATCHING_HEADERS.forEach((header, col) => {
    const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
    page.fillRgb("#e8eef4").strokeRgb("#111").lineWidthIn(0.012).rectIn(left, y, widths[col] ?? 0, headerH, "b");
    page.textIn({
      xIn: left + layout.cellPaddingIn,
      yIn: y + headerH * 0.68,
      text: header,
      sizePt: layout.typePt,
      font: "ArialNarrow",
      color: "#111111",
    });
  });

  if (rows.length === 0) {
    page.fillRgb("#fff").strokeRgb("#111").rectIn(x, y + headerH, width, dataH, "b");
    page.textIn({
      xIn: x + layout.cellPaddingIn,
      yIn: y + headerH + dataH * 0.55,
      text: "No IP Devices",
      sizePt: layout.typePt,
      font: "ArialNarrow",
      color: "#444444",
    });
  } else {
    rows.forEach((row, rowIndex) => {
      const top = y + headerH + rowIndex * dataH;
      const fill = rowIndex % 2 === 0 ? "#ffffff" : "#f7f9fb";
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
      values.forEach((value, col) => {
        const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
        page.fillRgb(fill).strokeRgb("#111").lineWidthIn(0.01).rectIn(left, top, widths[col] ?? 0, dataH, "b");
        page.textIn({
          xIn: left + layout.cellPaddingIn,
          yIn: top + Math.min(dataH * 0.62, layout.typePt / 72 + 0.12),
          text: value,
          sizePt: layout.typePt,
          font: "ArialNarrow",
          color: "#111111",
        });
      });
    });
  }

  page.textIn({
    xIn: x,
    yIn: box.y + box.h - pad - layout.footerIn + 0.18,
    text: `${rows.length} IP Device${rows.length === 1 ? "" : "s"} · ${layout.typePt.toFixed(1)} pt Arial Narrow`,
    sizePt: Math.max(8, layout.typePt - 1),
    font: "ArialNarrow",
    color: "#5a6570",
  });
}

function renderSheetPage(document: PrintDocument, sheet: Sheet): ReturnType<PdfPageBuilder["build"]> {
  const page = new PdfPageBuilder();
  drawTitleBlock(page, document, sheet);
  if (isPatchingSheet(sheet)) {
    drawPatchingTable(page, document, sheet, document.patchingTableStyle);
  } else {
    drawUnderlay(page, sheet);
    drawDevices(page, document, sheet);
    drawMarkers(page, sheet);
    drawNotes(page, sheet);
  }
  return page.build();
}

export function renderIssuePdf(document: PrintDocument, scope?: PrintScope): Uint8Array {
  const sheets = sheetsForIssue(document, scope);
  return writeArchDPdf(sheets.map((sheet) => renderSheetPage(document, sheet)));
}

export function validateIssueSet(document: PrintDocument, scope?: PrintScope): PrintScope {
  const sheets = issuedSheets(document);
  if (sheets.length === 0) {
    throw new IssueError("This Project has no Sheets to Issue");
  }
  return parsePrintScope(scope, sheets.length);
}

export { inspectIssuePdf, DEFAULT_PATCHING_TABLE_STYLE };
export type { PatchingTableStyle };
